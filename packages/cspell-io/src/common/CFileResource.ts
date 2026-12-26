import { assert } from '../errors/assert.js';
import type { BufferEncoding, TextEncoding } from '../models/BufferEncoding.js';
import type { FileReference, FileResource, TextFileResource } from '../models/FileResource.js';
import { calcEncodingFromBom, decodeToString, encodeString, isBinaryEncoding, isGZipped } from './encode-decode.js';
import { gunzip } from './gunzip/index.js';

export interface CFileResourceJson {
    url: string;
    content: string;
    encoding?: string | undefined;
    baseFilename?: string | undefined;
}

/** A file and its content, exactly as given. To decode the content, use `decodeFileResource`. */
export class CFileResource implements TextFileResource {
    readonly baseFilename?: string | undefined;
    readonly url: URL;
    readonly content: string | Uint8Array<ArrayBuffer>;
    readonly encoding: BufferEncoding | undefined;
    #text?: string;
    #textEncoding?: TextEncoding | undefined;
    #data?: Uint8Array<ArrayBuffer>;

    constructor(
        url: URL,
        content: string | Uint8Array<ArrayBuffer>,
        encoding: BufferEncoding | undefined,
        baseFilename: string | undefined,
    ) {
        this.url = url;
        this.content = content;
        this.encoding = encoding;
        this.baseFilename = baseFilename ?? ((url.protocol !== 'data:' && url.pathname.split('/').pop()) || undefined);
    }

    getText(encoding?: TextEncoding): string {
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
        const content = await decodeContent(this.content, this.encoding);
        this.#data = typeof content === 'string' ? encodeString(content, this.encoding) : content;
        return this.#data;
    }

    public toJson(): CFileResourceJson {
        return {
            url: this.url.href,
            content: isBinaryEncoding(this.encoding) ? contentToString(this.content) : this.getText(),
            encoding: this.encoding,
            baseFilename: this.baseFilename,
        };
    }

    static isCFileResource(obj: unknown): obj is CFileResource {
        return obj instanceof CFileResource;
    }

    static from(fileResource: FileResource): CFileResource;
    static from(fileReference: FileReference, content: string | Uint8Array<ArrayBuffer>): CFileResource;
    static from(fileReference: FileReference | URL, content: string | Uint8Array<ArrayBuffer>): CFileResource;
    static from(
        url: URL,
        content: string | Uint8Array<ArrayBuffer>,
        encoding?: BufferEncoding | undefined,
        baseFilename?: string | undefined,
    ): CFileResource;
    static from(
        urlOrFileResource: FileResource | FileReference | URL,
        content?: string | Uint8Array<ArrayBuffer>,
        encoding?: BufferEncoding,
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

export function fromFileResource(file: FileResource, encoding?: BufferEncoding): TextFileResource {
    if (!encoding) return CFileResource.from(file);
    return CFileResource.from(file.url, file.content, encoding, file.baseFilename);
}

/**
 * Decode the content of a file resource, as far as its encoding is known.
 *
 * - Gzip compressed content is decompressed.
 * - Content in `base64`, `base64url`, or `hex` is decoded into bytes. Those are also decompressed.
 *
 * Use it for a file resource that you created yourself. `readFile` already does this for you.
 *
 * The encoding of the file resource is applied first, then the one you pass.
 *
 * @param file - the file resource to decode. It isn't changed.
 * @param encoding - optional encoding, such as `base64` for how the content is stored, or `utf16le` for its text.
 *   If the text is known to be in a different encoding, the content is decoded into a string, and `encoding` becomes the
 *   encoding of the result.
 * @returns a new file resource. Its `encoding` is `undefined` if the encoding of the text is unknown. Use `getText()`
 *   to get the text.
 */
export async function decodeFileResource(file: FileResource, encoding?: BufferEncoding): Promise<TextFileResource> {
    const stored = file.encoding;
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
    content: FileResource['content'],
    encoding: BufferEncoding | undefined,
): Promise<FileResource['content']> {
    const data = await decompress(content);
    return isBinaryEncoding(encoding) ? decompress(decodeBinaryEncoding(data, encoding)) : data;
}

function isSameEncoding(a: TextEncoding, b: TextEncoding): boolean {
    return a.replace('-', '') === b.replace('-', '');
}

/** Decode the characters of `base64`, `base64url`, or `hex` into bytes. Any other bytes are returned as they are. */
function decodeBinaryEncoding(
    content: FileResource['content'],
    encoding: BufferEncoding | undefined,
): Uint8Array<ArrayBuffer> {
    if (typeof content !== 'string' && !isBinaryEncoding(encoding)) return content;
    return encodeString(contentToString(content), encoding);
}

function contentToString(content: FileResource['content']): string {
    return typeof content === 'string' ? content : decodeToString(content);
}

/** Some files are compressed twice. */
const maxDecompressPasses = 2;

async function decompress(content: FileResource['content']): Promise<FileResource['content']> {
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
 * @param baseFilename - optional new base filename. By default, the base filename of the file resource is kept.
 * @returns a new file resource with the same content and encoding.
 */
export function renameFileResource(file: FileResource, url: URL, baseFilename?: string): FileResource {
    return CFileResource.from(url, file.content, file.encoding, baseFilename ?? file.baseFilename);
}
