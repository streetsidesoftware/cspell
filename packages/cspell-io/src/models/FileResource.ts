import type { BufferEncoding } from './BufferEncoding.js';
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

    /**
     * - `true` if the content had been gzip compressed.
     * - `false` if the content was NOT gzip compressed.
     * - `undefined` if it is unknown
     */
    readonly gz?: boolean | undefined;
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
}

export interface TextFileResource extends FileResource {
    /**
     * Extract the text of the file.
     *
     * Calling it on compressed content is deprecated and will stop working. `readFile` decompresses the content, unless
     * its `decompress` option is `false`.
     *
     * @param encoding - optional encoding to use when decoding the content.
     *   by default it uses the encoding of the file if one was specified, otherwise it uses `utf8`.
     *   If the content is a string, then the encoding is ignored.
     */
    getText(encoding?: BufferEncoding): string;

    /**
     * Get the bytes of the file.
     * @param gunzip - gunzip the data.
     *   - `true` or `undefined` to gunzip the data if it is gzip compressed.
     *   - `false` to return the data as is.
     * @returns the bytes of the file.
     */
    getBytes(gunzip?: boolean): Promise<Uint8Array<ArrayBuffer>>;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
