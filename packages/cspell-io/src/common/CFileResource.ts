import { assert } from '../errors/assert.js';
import type { BufferEncoding, EncodingChain, TextEncoding } from '../models/BufferEncoding.js';
import type {
    DecodableTextFileResource,
    FileReference,
    FileResource,
    FileResourceContent,
} from '../models/FileResource.js';
import {
    calcEncodingFromBom,
    decode,
    decodeToString,
    encodeString,
    isBinaryEncoding,
    isGZipped,
} from './encode-decode.js';
import { assertBufferEncoding, decodeChain, encodeChain, isSameEncoding } from './encodingChain.js';
import { filenameFromUrl } from './filenameFromUrl.js';
import { gunzip } from './gunzip/index.js';

export interface CFileResourceJson {
    url: string;
    /** A string is the content itself. An object is content that was bytes. */
    content: string | BytesJson;
    encoding?: EncodingChain | undefined;
    baseFilename?: string | undefined;
}

interface BytesJson {
    data: string;
    /** How `data` stores the bytes. By default, it is `base64`. It isn't related to the encoding of the file. */
    encoding?: 'base64' | 'utf8' | undefined;
}

/** A file and its content, exactly as given. */
export class CFileResource implements DecodableTextFileResource {
    readonly baseFilename?: string | undefined;
    readonly url: URL;
    readonly content: FileResourceContent;
    readonly encoding: EncodingChain | undefined;
    #text?: string;
    #textEncoding?: TextEncoding | undefined;
    #data?: Uint8Array<ArrayBuffer>;

    constructor(
        url: URL,
        content: FileResourceContent,
        encoding: EncodingChain | undefined,
        baseFilename: string | undefined,
    ) {
        this.url = url;
        this.content = content;
        this.encoding = encoding;
        this.baseFilename = baseFilename ?? filenameFromUrl(url);
    }

    getText(encoding?: TextEncoding): string {
        assertBufferEncoding(this.encoding);
        const isBinary = isBinaryEncoding(this.encoding);
        if (typeof this.content === 'string' && !isBinary) return this.content;

        const textEncoding = isBinary ? encoding : (this.encoding ?? encoding);
        if (this.#text === undefined || this.#textEncoding !== textEncoding) {
            this.#text = decodeToString(decodeBinaryEncoding(this.content, this.encoding), textEncoding);
            this.#textEncoding = textEncoding;
        }
        return this.#text;
    }

    async getBytes(): Promise<Uint8Array<ArrayBuffer>> {
        if (this.#data) return this.#data;
        assertBufferEncoding(this.encoding);
        const content = await decodeContent(this.content, this.encoding);
        this.#data = typeof content === 'string' ? encodeString(content, this.encoding) : content;
        return this.#data;
    }

    async decode(encoding?: EncodingChain): Promise<CFileResource> {
        let content = this.content;
        // Without an encoding of its own, the content is only described by `encoding`.
        if (this.encoding || !encoding) content = await decodeChain(content, this.encoding);
        if (encoding) content = await decodeChain(content, encoding);
        return this.#with(content, undefined);
    }

    async encode(encoding?: EncodingChain): Promise<CFileResource> {
        const encoded = await encodeChain(this.content, this.encoding, encoding);
        return this.#with(encoded.content, encoded.encoding);
    }

    #with(content: FileResourceContent, encoding: EncodingChain | undefined): CFileResource {
        if (content === this.content && encoding === this.encoding) return this;
        return new CFileResource(this.url, content, encoding, this.baseFilename);
    }

    /** Convert to JSON without losing anything. {@link CFileResource.fromJSON} reads it back. */
    toJSON(): CFileResourceJson {
        return {
            url: this.url.href,
            content: typeof this.content === 'string' ? this.content : bytesToJson(this.content),
            encoding: this.encoding,
            baseFilename: this.baseFilename,
        };
    }

    static fromJSON(json: CFileResourceJson): CFileResource {
        const content = typeof json.content === 'string' ? json.content : bytesFromJson(json.content);
        return new CFileResource(new URL(json.url), content, json.encoding, json.baseFilename);
    }

    static isCFileResource(obj: unknown): obj is CFileResource {
        return obj instanceof CFileResource;
    }

    static from(fileResource: FileResource): CFileResource;
    static from(fileReference: FileReference, content: FileResourceContent): CFileResource;
    static from(fileReference: FileReference | URL, content: FileResourceContent): CFileResource;
    static from(
        url: URL,
        content: FileResourceContent,
        encoding?: EncodingChain | undefined,
        baseFilename?: string | undefined,
    ): CFileResource;
    static from(
        urlOrFileResource: FileResource | FileReference | URL,
        content?: FileResourceContent,
        encoding?: EncodingChain,
        baseFilename?: string | undefined,
    ): CFileResource {
        if (CFileResource.isCFileResource(urlOrFileResource)) {
            if (content) {
                const { url, encoding, baseFilename } = urlOrFileResource;
                return new CFileResource(url, content, encoding, baseFilename);
            }
            return urlOrFileResource;
        }
        if (urlOrFileResource instanceof URL) {
            assert(content !== undefined);
            return new CFileResource(urlOrFileResource, content, encoding, baseFilename);
        }
        if (content !== undefined) {
            const fileRef = urlOrFileResource;
            return new CFileResource(fileRef.url, content, fileRef.encoding, fileRef.baseFilename);
        }
        assert('content' in urlOrFileResource && urlOrFileResource.content !== undefined);
        const fileResource = urlOrFileResource;
        return new CFileResource(
            fileResource.url,
            fileResource.content,
            fileResource.encoding,
            fileResource.baseFilename,
        );
    }
}

/**
 * Create a text file resource from a file resource.
 *
 * The content is kept as it is. For compressed content, use {@link decodeFileResource}.
 *
 * @param file - the file resource to use
 * @param encoding - optional encoding of the content. It replaces the encoding in `file`.
 */
export function fromFileResource(file: FileResource, encoding?: BufferEncoding): DecodableTextFileResource {
    if (!encoding) return CFileResource.from(file);
    return CFileResource.from(file.url, file.content, encoding, file.baseFilename);
}

/**
 * Decode the content of a file resource, as far as its encoding is known.
 *
 * - Gzip compressed content is decompressed.
 * - Content in `base64`, `base64url`, or `hex` is decoded into bytes. Those are also decompressed.
 *
 * The encoding in `file` is applied first, then `encoding`. If both are `base64`, `base64url`, or `hex`, `encoding` is
 * ignored.
 *
 * @param file - the file resource to decode. It isn't changed.
 * @param encoding - optional encoding, such as `base64` for how the content is stored, or `utf16le` for its text.
 *   If the text is known to be in a different encoding, the content is decoded into a string, and `encoding` becomes the
 *   encoding of the result.
 * @returns a new file resource. Its `encoding` is `undefined` if the encoding of the text is unknown.
 */
export async function decodeFileResource(
    file: FileResource,
    encoding?: BufferEncoding,
): Promise<DecodableTextFileResource> {
    const stored = file.encoding;
    assertBufferEncoding(stored);
    let content = await decodeContent(file.content, stored);
    if (isBinaryEncoding(encoding) && !isBinaryEncoding(stored)) {
        const text = typeof content === 'string' ? content : decodeToString(content, stored);
        content = await decodeContent(text, encoding);
        return CFileResource.from(file.url, content, undefined, file.baseFilename);
    }

    const storedTextEncoding = isBinaryEncoding(stored) ? undefined : stored;
    const textEncoding = isBinaryEncoding(encoding) ? undefined : (encoding ?? storedTextEncoding);
    if (typeof content !== 'string' && textEncoding) {
        const actualEncoding = calcEncodingFromBom(content) ?? storedTextEncoding ?? textEncoding;
        if (!isSameEncoding(actualEncoding, textEncoding)) {
            content = decodeToString(content, actualEncoding);
        }
    }
    return CFileResource.from(file.url, content, textEncoding, file.baseFilename);
}

/** Decompress the content, and decode `base64`, `base64url`, or `hex` into bytes. Text is returned as it is. */
async function decodeContent(
    content: FileResourceContent,
    encoding: BufferEncoding | undefined,
): Promise<FileResourceContent> {
    const data = await decompress(content);
    return isBinaryEncoding(encoding) ? decompress(decodeBinaryEncoding(data, encoding)) : data;
}

/** Decode the characters of `base64`, `base64url`, or `hex` into bytes. Any other bytes are returned as they are. */
function decodeBinaryEncoding(
    content: FileResourceContent,
    encoding: BufferEncoding | undefined,
): Uint8Array<ArrayBuffer> {
    if (typeof content !== 'string' && !isBinaryEncoding(encoding)) return content;
    return encodeString(contentToString(content), encoding);
}

function contentToString(content: FileResourceContent): string {
    return typeof content === 'string' ? content : decodeToString(content);
}

/** With `ignoreBOM`, a byte order mark is kept in the text. */
const strictDecoderUTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** Store bytes as text if they are readable, otherwise as `base64`. */
function bytesToJson(bytes: Uint8Array<ArrayBuffer>): BytesJson {
    const text = readableText(bytes);
    return text === undefined ? { data: decode(bytes, 'base64') } : { data: text, encoding: 'utf8' };
}

/**
 * Decode bytes that are valid UTF-8 and don't contain a zero byte.
 *
 * ASCII text in UTF-16 is also valid UTF-8, but it isn't readable that way. Every other byte is zero.
 *
 * @returns the text, or `undefined` for any other bytes.
 */
function readableText(bytes: Uint8Array<ArrayBuffer>): string | undefined {
    if (bytes.includes(0)) return undefined;
    try {
        return strictDecoderUTF8.decode(bytes);
    } catch {
        return undefined;
    }
}

function bytesFromJson(json: BytesJson): Uint8Array<ArrayBuffer> {
    return encodeString(json.data, json.encoding ?? 'base64');
}

/** Some files are compressed twice. */
const maxDecompressPasses = 2;

async function decompress(content: FileResourceContent): Promise<FileResourceContent> {
    if (typeof content === 'string') return content;
    let data = content;
    for (let i = 0; i < maxDecompressPasses && isGZipped(data); ++i) {
        data = await gunzip(data);
    }
    return data;
}

/**
 * Create a copy of a file resource with a different URL.
 *
 * @param file - the file resource to copy. It isn't changed.
 * @param url - the new URL
 * @param baseFilename - optional new base filename. By default, it is the filename in `url`. If `url` doesn't have one,
 *   the base filename of the file resource is kept.
 * @returns a new file resource with the same content and encoding.
 */
export function renameFileResource(file: FileResource, url: URL, baseFilename?: string): FileResource {
    const newBaseFilename = baseFilename ?? filenameFromUrl(url) ?? file.baseFilename;
    return CFileResource.from(url, file.content, file.encoding, newBaseFilename);
}
