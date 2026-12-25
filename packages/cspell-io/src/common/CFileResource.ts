import { assert } from '../errors/assert.js';
import type { BufferEncoding, TextEncoding } from '../models/BufferEncoding.js';
import type { FileReference, FileResource, TextFileResource } from '../models/FileResource.js';
import { decode, decodeToString, encodeString, isBinaryEncoding, isGZipped } from './encode-decode.js';
import { gunzip } from './gunzip/index.js';

export interface CFileResourceJson {
    url: string;
    content: string;
    encoding?: string | undefined;
    baseFilename?: string | undefined;
    gz: boolean;
}

/** A file and its content, exactly as given. To decode the content, use `decodeFileResource`. */
export class CFileResource implements TextFileResource {
    readonly baseFilename?: string | undefined;
    readonly url: URL;
    readonly content: string | Uint8Array<ArrayBuffer>;
    readonly encoding: BufferEncoding | undefined;
    #gz?: boolean | undefined;
    #text?: string;
    #data?: Uint8Array<ArrayBuffer>;

    constructor(
        url: URL,
        content: string | Uint8Array<ArrayBuffer>,
        encoding: BufferEncoding | undefined,
        baseFilename: string | undefined,
        gz: boolean | undefined,
    ) {
        this.url = url;
        this.content = content;
        this.encoding = encoding;
        this.baseFilename = baseFilename ?? ((url.protocol !== 'data:' && url.pathname.split('/').pop()) || undefined);
        this.#gz = gz;
    }

    get gz(): boolean {
        if (this.#gz !== undefined) return this.#gz;
        if (this.url.pathname.endsWith('.gz')) return true;
        if (typeof this.content === 'string') return false;
        return isGZipped(this.content);
    }

    getText(encoding?: TextEncoding): string {
        if (this.#text !== undefined) return this.#text;
        const text = typeof this.content === 'string' ? this.content : decode(this.content, encoding ?? this.encoding);
        this.#text = text;
        return text;
    }

    async getBytes(): Promise<Uint8Array<ArrayBuffer>> {
        if (typeof this.content !== 'string') return this.content;
        this.#data ??= encodeString(this.content, this.encoding);
        return this.#data;
    }

    public toJson(): CFileResourceJson {
        return {
            url: this.url.href,
            content: this.getText(),
            encoding: this.encoding,
            baseFilename: this.baseFilename,
            gz: this.gz,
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
        gz?: boolean,
    ): CFileResource;
    static from(
        urlOrFileResource: FileResource | FileReference | URL,
        content?: string | Uint8Array<ArrayBuffer>,
        encoding?: BufferEncoding,
        baseFilename?: string | undefined,
        gz?: boolean,
    ): CFileResource {
        if (CFileResource.isCFileResource(urlOrFileResource)) {
            if (content) {
                const { url, encoding, baseFilename, gz } = urlOrFileResource;
                return new CFileResource(url, content, encoding, baseFilename, gz);
            }
            return urlOrFileResource;
        }
        if (urlOrFileResource instanceof URL) {
            assert(content !== undefined);
            return new CFileResource(urlOrFileResource, content, encoding, baseFilename, gz);
        }
        if (content !== undefined) {
            const fileRef = urlOrFileResource;
            return new CFileResource(fileRef.url, content, fileRef.encoding, fileRef.baseFilename, fileRef.gz);
        }
        assert('content' in urlOrFileResource && urlOrFileResource.content !== undefined);
        const fileResource = urlOrFileResource;
        return new CFileResource(
            fileResource.url,
            fileResource.content,
            fileResource.encoding,
            fileResource.baseFilename,
            fileResource.gz,
        );
    }
}

export function fromFileResource(fileResource: FileResource, encoding?: BufferEncoding): TextFileResource {
    return CFileResource.from(encoding ? { ...fileResource, gz: fileResource.gz, encoding } : fileResource);
}

/**
 * Decode the content of a file.
 *
 * - Gzip compressed content is decompressed.
 * - Content in `base64`, `base64url`, or `hex` is decoded into bytes. Those are also decompressed.
 *
 * Text in bytes isn't decoded. `getText()` does that.
 *
 * @param file - the file to decode.
 * @param encoding - the requested encoding. The default is the encoding of the file.
 */
export async function decodeFileResource(file: FileResource, encoding?: BufferEncoding): Promise<TextFileResource> {
    const { url, baseFilename } = file;
    // The file knows how a string is encoded. For bytes, its encoding can be the one they were decoded from.
    const contentEncoding =
        typeof file.content === 'string' && isBinaryEncoding(file.encoding) ? file.encoding : encoding;
    let gz = file.gz || isGZipped(file.content);
    let content = await decompress(file.content);
    if (isBinaryEncoding(contentEncoding)) {
        const text = typeof content === 'string' ? content : decodeToString(content);
        const bytes = encodeString(text, contentEncoding);
        gz ||= isGZipped(bytes);
        content = await decompress(bytes);
    }
    const textEncoding = encoding ?? file.encoding;
    return CFileResource.from(
        url,
        content,
        isBinaryEncoding(textEncoding) ? undefined : textEncoding,
        baseFilename,
        gz || undefined,
    );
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

export function renameFileResource(fileResource: FileResource, url: URL): FileResource {
    return CFileResource.from({ ...fileResource, gz: fileResource.gz, url });
}
