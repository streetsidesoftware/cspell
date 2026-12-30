import type { EncodingChain, TextEncoding } from './BufferEncoding.js';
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
    readonly encoding?: EncodingChain | undefined;
}

export interface FileResourceRequest {
    /**
     * The URL of the File
     */
    readonly url: URL;

    /**
     * The encoding to use when reading the file.
     */
    readonly encoding?: EncodingChain | undefined;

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
     * The encodings that were applied to `content`, or `undefined` if none are known.
     */
    readonly encoding?: EncodingChain | undefined;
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

    /**
     * Decode the content into text or data.
     *
     * Every encoding of the file resource is decoded, starting with the last one. Then the ones in `encoding` are
     * decoded. Use `encoding` for what you know about the content that the file resource doesn't say.
     *
     * The result has no encoding. Its content is:
     *
     * - A string, when the first encoding is a text encoding, such as `utf8`. If you give `encoding`, its first one
     *   counts.
     * - Bytes in any other case. A string that needs no decoding stays a string.
     *
     * Some encodings are recognized from the content:
     *
     * - Gzip compressed content is decompressed, even if `gzip` isn't in the encoding. This is done once at the end of
     *   the file resource's encoding, if it has one, and once at the end of `encoding`, if you give it. Without either,
     *   it is done once. To decompress further, call `decode` on the result.
     * - The characters of `base64`, `base64url`, or `hex` can be stored in UTF-16, if that is the last encoding. This
     *   is usually recognized.
     *
     * A text encoding is always used, even if the content looks different. For text in an unknown encoding, use
     * `decode()`, and then {@link getText}.
     *
     * The file resource isn't changed.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'aGVsbG8=', encoding: 'base64' });
     * const text = (await file.decode('utf8')).content;
     * // 'hello'
     *
     * @param encoding - optional encodings of the decoded content, such as `utf8` or `utf8, gzip`.
     */
    decode(encoding?: EncodingChain): Promise<DecodableTextFileResource>;

    /**
     * Encode the content, for example to store it.
     *
     * Without `encoding`, a string becomes bytes, in the text encoding at the end of the file resource's encoding, or
     * else in `utf8`. Bytes are preserved.
     *
     * With `encoding`, each of its encodings is applied to the content, in order:
     *
     * - `gzip` compresses it.
     * - `base64`, `base64url`, and `hex` turn it into a string.
     * - A text encoding, such as `utf16le`, turns a string into bytes. If the content already is text in another
     *   encoding, it is converted. For bytes whose text encoding isn't known, it only says what they are.
     *
     * The encoding of the result says everything that was applied, so `decode` can decode it again.
     *
     * The file resource isn't changed.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'hello' });
     * const encoded = await file.encode('base64');
     * // encoded.content is 'aGVsbG8=', and encoded.encoding is 'utf8, base64'.
     *
     * @param encoding - optional encodings to apply, such as `utf8, gzip, base64`.
     */
    encode(encoding?: EncodingChain): Promise<DecodableTextFileResource>;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
