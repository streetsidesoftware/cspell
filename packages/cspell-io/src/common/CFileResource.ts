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

/**
 * A file and its content.
 *
 * The content is never base64 or hex. When the encoding is `base64`, `base64url`, or `hex`:
 * - A string is decoded into bytes.
 * - Bytes are kept as they are.
 * - `encoding` becomes `undefined`, because the encoding of the text is unknown.
 */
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
        const isBinary = isBinaryEncoding(encoding);
        this.content = isBinary && typeof content === 'string' ? encodeString(content, encoding) : content;
        this.encoding = isBinary ? undefined : encoding;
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

    async getBytes(unzip?: boolean): Promise<Uint8Array<ArrayBuffer>> {
        if (unzip !== false && this.#data !== undefined) return this.#data;
        if (typeof this.content === 'string') {
            this.#data = encodeString(this.content, this.encoding);
            return this.#data;
        }
        if (unzip !== false && isGZipped(this.content)) {
            this.#data = await gunzip(this.content);
            return this.#data;
        }
        return this.content;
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
    const file = CFileResource.from(fileResource);
    if (!encoding || encoding === file.encoding) return file;
    return new CFileResource(file.url, file.content, encoding, file.baseFilename, file.gz);
}

/**
 * Turn a file into the content to use, from the content as it is stored.
 *
 * - Gzip compressed content is decompressed.
 * - Content in `base64`, `base64url`, or `hex` is decoded into bytes. Those are also decompressed.
 *
 * @param file - the file as it is stored.
 * @param encoding - the encoding of the stored content.
 * @param decompress - `false` to leave compressed content as it is.
 */
export async function fromStoredFile(
    file: FileResource,
    encoding: BufferEncoding | undefined,
    decompress: boolean = true,
): Promise<TextFileResource> {
    // `CFileResource` decodes a string, but not bytes, when the file itself has such an encoding.
    const isDecoded = typeof file.content === 'string' && isBinaryEncoding(file.encoding);
    const isEncoded = isBinaryEncoding(encoding) && !isDecoded;
    const stored = await unzip(fromFileResource(file, isEncoded ? undefined : encoding));
    return isEncoded ? unzip(decodeStored(stored, encoding)) : stored;

    async function unzip(file: TextFileResource): Promise<TextFileResource> {
        if (!decompress || !isGZipped(file.content)) return file;
        return CFileResource.from(file, await file.getBytes());
    }
}

function decodeStored(file: FileResource, encoding: BufferEncoding): TextFileResource {
    const { url, content, baseFilename, gz } = file;
    const text = typeof content === 'string' ? content : decodeToString(content);
    // The decoded content can be compressed when the stored content isn't.
    return CFileResource.from(url, text, encoding, baseFilename, gz || undefined);
}

export function renameFileResource(fileResource: FileResource, url: URL): FileResource {
    return CFileResource.from({ ...fileResource, url });
}
