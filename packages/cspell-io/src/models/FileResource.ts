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

export type FileResourceContent = string | Uint8Array<ArrayBuffer>;

export interface FileResource extends FileReference {
    /**
     * The contents of the file
     */
    readonly content: FileResourceContent;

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
     * The content must not be compressed.
     *
     * The content is decoded with the encoding of the file resource. For `base64`, `base64url`, and `hex`, that gives
     * bytes, and the text is in those bytes.
     *
     * If the bytes start with a byte order mark (BOM), it is used instead of any other encoding.
     *
     * @param encoding - optional encoding of the text, used only if the file resource doesn't tell it. By default, UTF-16
     *   is detected if possible, otherwise it uses `utf8`.
     */
    getText(encoding?: TextEncoding): string;

    /**
     * Get the bytes of the file, decompressed.
     *
     * Content in `base64`, `base64url`, or `hex` is decoded. A string of text is encoded with the encoding of the file
     * resource, or with `utf8` if it doesn't have one.
     *
     * @returns the bytes of the file.
     */
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
