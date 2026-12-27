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

export interface ReadFileOptions {
    /**
     * The encoding to use when reading the file.
     */
    readonly encoding?: BufferEncoding | undefined;

    /**
     * The signal to use to abort the request.
     */
    readonly signal?: AbortSignal | undefined;
}

export type ReadFileOptionsOrEncoding = ReadFileOptions | BufferEncoding;

export interface FileResourceRequest extends ReadFileOptions {
    /**
     * The URL of the File
     */
    readonly url: URL;
}

export type FileResourceContent = string | Uint8Array<ArrayBuffer>;

export interface FileResource extends FileReference {
    /**
     * The contents of the file
     */
    readonly content: FileResourceContent;

    /**
     * The encoding of `content`, or `undefined` if it is unknown.
     */
    readonly encoding?: BufferEncoding | undefined;
}

export interface TextFileResource extends FileResource {
    /**
     * Extract the text of the file.
     *
     * @param encoding - optional encoding of the text, used only if the file resource doesn't tell it.
     */
    getText(encoding?: TextEncoding): string;

    /**
     * Get the bytes of the file.
     */
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
}

/**
 * A text file resource that decodes its own content.
 */
export interface DecodableTextFileResource extends TextFileResource {
    /**
     * Extract the text of the file.
     *
     * The content is decoded with the encoding of the file resource:
     *
     * - Content in `base64`, `base64url`, or `hex` is decoded into bytes, and the text is read from those.
     * - If the bytes start with a byte order mark (BOM), it is used instead of any other encoding.
     *
     * The content must not be compressed.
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
     */
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
