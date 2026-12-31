import type { BufferEncoding, EncodingChain, TextEncoding } from './BufferEncoding.js';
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
     * The encodings that were applied before `encoding`, in order, such as `utf8, gzip`. Together they say how to decode
     * the content.
     *
     * Only the virtual file system and the methods of {@link DecodableTextFileResource} use it.
     */
    readonly encodingChain?: EncodingChain | undefined;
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
     * The encoding of `content`, or `undefined` if it is unknown.
     */
    readonly encoding?: BufferEncoding | undefined;
}

export interface TextFileResource extends FileResource {
    /**
     * Get the content as text.
     *
     * The content isn't decoded, and the encodings of the file aren't used:
     *
     * - A string is returned as it is.
     * - Bytes are read as text.
     * - Gzip compressed bytes are returned as base64.
     *
     * @param encoding - optional encoding of the text, if it is known. It is always used, even if the bytes look
     *   different. By default, UTF-16 is detected if possible, otherwise it uses `utf8`.
     */
    getText(encoding?: TextEncoding): string;

    /**
     * Get the decoded content as bytes.
     *
     * - Every encoding of the file is decoded. Gzip compressed content is decompressed, even if the encoding doesn't say
     *   that it is compressed.
     * - If the decoded content is a string, it is returned as UTF-8.
     */
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
}

/**
 * A text file resource that can decode and encode its content.
 *
 * Its encodings are the ones in `encodingChain`, and then `encoding`. The result of `decode` and `encode` has all of them
 * in `encodingChain`, and its `encoding` is empty.
 */
export interface DecodableTextFileResource extends TextFileResource {
    /**
     * Decode the content into text or data.
     *
     * Every encoding of the file resource is decoded, starting with the last one. Then the ones in `encoding` are
     * decoded. Use `encoding` for encodings of the content that the file resource doesn't name.
     *
     * The result has no encoding. Its content is:
     *
     * - A string, when the first encoding is a text encoding, such as `utf8`. With `encoding`, its first one counts.
     * - Bytes in any other case. A string that needs no decoding stays a string.
     *
     * Some encodings are recognized from the content:
     *
     * - Gzip compressed content is decompressed, even if `gzip` isn't named. This is done once at the end of
     *   the file resource's encodings, if it has any, and once at the end of `encoding`, if it is given. Without either,
     *   it is done once. To decompress further, call `decode` on the result.
     * - If the last encoding is `base64`, `base64url`, or `hex`, its characters can be stored in UTF-16. This is usually
     *   recognized.
     *
     * A text encoding is always used, even if the content looks different. For text in an unknown encoding, use
     * `decode()`, and then {@link getText}.
     *
     * Naming `gzip` for content that isn't compressed is an error. Leave it out if that isn't known.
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
     * Without `encoding`, a string becomes bytes, in the text encoding at the end of the file resource's encodings, or
     * else in `utf8`. Bytes are preserved.
     *
     * With `encoding`, each of its encodings is applied to the content, in order:
     *
     * - `gzip` compresses it.
     * - `base64`, `base64url`, and `hex` turn it into a string.
     * - A text encoding, such as `utf16le`, turns a string into bytes. If the content already is text in another
     *   encoding, it is converted. For bytes whose text encoding isn't known, it only says what they are.
     *
     * The `encodingChain` of the result says everything that was applied, so `decode` can decode it again.
     *
     * The file resource isn't changed.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'hello' });
     * const encoded = await file.encode('base64');
     * // encoded.content is 'aGVsbG8=', and encoded.encodingChain is 'utf8, base64'.
     *
     * @param encoding - optional encodings to apply, such as `utf8, gzip, base64`.
     */
    encode(encoding?: EncodingChain): Promise<DecodableTextFileResource>;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
