import type { BufferEncoding, TextEncoding } from './BufferEncoding.js';
export interface FileReference {
    /**
     * The URL of the File
     */
    readonly url: URL;
    /**
     * The filename of the file if known.
     * Useful for `data:` urls.
     */
    readonly baseFilename?: string | undefined;

    /**
     * The encoding to use when reading the file.
     */
    readonly encoding?: BufferEncoding | undefined;
}

export interface FileResourceRequest {
    /**
     * The URL of the File
     */
    readonly url: URL;

    /**
     * The encoding to use when reading the file.
     */
    readonly encoding?: BufferEncoding | undefined;

    /**
     * The signal to use to abort the request.
     */
    readonly signal?: AbortSignal | undefined;
}

export interface FileResource extends FileReference {
    /**
     * The contents of the file
     */
    readonly content: string | Uint8Array<ArrayBuffer>;

    /**
     * The encoding of `content`.
     *
     * After reading a file, it is the encoding of the text, or `undefined` if it is unknown.
     */
    readonly encoding?: BufferEncoding | undefined;
}

export interface TextFileResource extends FileResource {
    /**
     * Extract the text of the file.
     *
     * The content must not be compressed. `readFile` and `decodeFileResource` decompress it.
     *
     * @param encoding - optional encoding to use when decoding the content.
     *   by default it uses the encoding of the file if one was specified, otherwise it uses `utf8`.
     *   If the content is a string, then the encoding is ignored.
     */
    getText(encoding?: TextEncoding): string;

    /**
     * Get the bytes of the file.
     * @returns the bytes of the file.
     */
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
