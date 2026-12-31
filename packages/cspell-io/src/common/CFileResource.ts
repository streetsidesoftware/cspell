import { assert } from '../errors/assert.js';
import type { BufferEncoding, EncodingChain, TextEncoding } from '../models/BufferEncoding.js';
import type {
    DecodableTextFileResource,
    FileReference,
    FileResource,
    FileResourceContent,
} from '../models/FileResource.js';
import { decode, decodeText, determineTextEncoding, encodeString, isGZipped } from './encode-decode.js';
import { appendEncodingToContent, decodeChain, joinEncodingChains } from './encodingChain.js';
import { filenameFromUrl } from './filenameFromUrl.js';

export interface CFileResourceJson {
    url: string;
    /** A string is the content itself. An object is content that was bytes. */
    content: string | BytesJson;
    encoding?: BufferEncoding | undefined;
    encodingChain?: EncodingChain | undefined;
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
    readonly encoding: BufferEncoding | undefined;
    readonly encodingChain: EncodingChain | undefined;
    #text?: string;
    #textEncoding?: TextEncoding | undefined;
    #data?: Uint8Array<ArrayBuffer>;

    constructor(
        url: URL,
        content: FileResourceContent,
        encoding: BufferEncoding | undefined,
        baseFilename: string | undefined,
        encodingChain?: EncodingChain | undefined,
    ) {
        this.url = url;
        this.content = content;
        this.encoding = encoding;
        this.encodingChain = encodingChain;
        this.baseFilename = baseFilename ?? filenameFromUrl(url);
    }

    getText(encoding?: TextEncoding): string {
        if (typeof this.content === 'string') return this.content;
        if (this.#text === undefined || this.#textEncoding !== encoding) {
            this.#text = bytesToText(this.content, encoding);
            this.#textEncoding = encoding;
        }
        return this.#text;
    }

    async getBytes(): Promise<Uint8Array<ArrayBuffer>> {
        if (this.#data) return this.#data;
        const { content } = await this.decode();
        this.#data = typeof content === 'string' ? encodeString(content) : content;
        return this.#data;
    }

    async decode(encodingChain?: EncodingChain): Promise<CFileResource> {
        const ownChain = this.#fullChain();
        let content = this.content;
        // Decoding also decompresses, even without a chain. So without its own chain, only decode the given one.
        if (ownChain || !encodingChain) content = await decodeChain(content, ownChain);
        if (encodingChain) content = await decodeChain(content, encodingChain);
        return this.#withContent(content, undefined);
    }

    async encode(encodingChain?: EncodingChain): Promise<CFileResource> {
        const encoded = await appendEncodingToContent(this.content, this.#fullChain(), encodingChain);
        return this.#withContent(encoded.content, encoded.encodingChain);
    }

    #fullChain(): EncodingChain | undefined {
        return joinEncodingChains(this.encodingChain, this.encoding);
    }

    #withContent(content: FileResourceContent, encodingChain: EncodingChain | undefined): CFileResource {
        const isSame = content === this.content && encodingChain === this.encodingChain && !this.encoding;
        return isSame ? this : new CFileResource(this.url, content, undefined, this.baseFilename, encodingChain);
    }

    /** Convert to JSON without losing anything. {@link CFileResource.fromJSON} reads it back. */
    toJSON(): CFileResourceJson {
        return {
            url: this.url.href,
            content: typeof this.content === 'string' ? this.content : bytesToJson(this.content),
            encoding: this.encoding,
            encodingChain: this.encodingChain,
            baseFilename: this.baseFilename,
        };
    }

    static fromJSON(json: CFileResourceJson): CFileResource {
        const content = typeof json.content === 'string' ? json.content : bytesFromJson(json.content);
        return new CFileResource(new URL(json.url), content, json.encoding, json.baseFilename, json.encodingChain);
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
        encoding?: BufferEncoding | undefined,
        baseFilename?: string | undefined,
    ): CFileResource;
    static from(
        urlOrFileResource: FileResource | FileReference | URL,
        content?: FileResourceContent,
        encoding?: BufferEncoding,
        baseFilename?: string | undefined,
    ): CFileResource {
        if (CFileResource.isCFileResource(urlOrFileResource)) {
            if (content) {
                const { url, encoding, baseFilename, encodingChain } = urlOrFileResource;
                return new CFileResource(url, content, encoding, baseFilename, encodingChain);
            }
            return urlOrFileResource;
        }
        if (urlOrFileResource instanceof URL) {
            assert(content !== undefined);
            return new CFileResource(urlOrFileResource, content, encoding, baseFilename);
        }
        if (content !== undefined) {
            const { url, encoding, baseFilename, encodingChain } = urlOrFileResource;
            return new CFileResource(url, content, encoding, baseFilename, encodingChain);
        }
        assert('content' in urlOrFileResource && urlOrFileResource.content !== undefined);
        const fileResource = urlOrFileResource;
        return new CFileResource(
            fileResource.url,
            fileResource.content,
            fileResource.encoding,
            fileResource.baseFilename,
            fileResource.encodingChain,
        );
    }
}

/**
 * Create a text file resource from a file resource.
 *
 * The content is kept as it is. To decode it, use `decode` on the result.
 *
 * @param file - the file resource to use
 * @param encoding - optional encoding of the content. It replaces all encodings in `file`.
 */
export function fromFileResource(file: FileResource, encoding?: BufferEncoding): DecodableTextFileResource {
    if (!encoding) return CFileResource.from(file);
    return CFileResource.from(file.url, file.content, encoding, file.baseFilename);
}

/**
 * Decode the content of a file resource into text or data.
 *
 * It does the same as {@link DecodableTextFileResource.decode}, for any file resource.
 *
 * @param file - the file resource to decode. It isn't changed.
 * @param encodingChain - optional encodings that the file resource doesn't name, such as `utf8` or `utf8, gzip`.
 * @returns a new file resource without encodings.
 */
export async function decodeFileResource(
    file: FileResource,
    encodingChain?: EncodingChain,
): Promise<DecodableTextFileResource> {
    return CFileResource.from(file).decode(encodingChain);
}

/** Compressed data isn't text. As `base64`, all of it is still there. */
function bytesToText(bytes: Uint8Array<ArrayBuffer>, encoding: TextEncoding | undefined): string {
    if (isGZipped(bytes)) return decode(bytes, 'base64');
    return decodeText(bytes, encoding ?? determineTextEncoding(bytes));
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

/**
 * Create a copy of a file resource with a different URL.
 *
 * @param file - the file resource to copy. It isn't changed.
 * @param url - the new URL
 * @param baseFilename - optional new base filename. By default, it is the filename in `url`. If `url` doesn't have one,
 *   the base filename of the file resource is kept.
 * @returns a new file resource with the same content and encodings.
 */
export function renameFileResource(file: FileResource, url: URL, baseFilename?: string): FileResource {
    const newBaseFilename = baseFilename ?? filenameFromUrl(url) ?? file.baseFilename;
    return new CFileResource(url, file.content, file.encoding, newBaseFilename, file.encodingChain);
}
