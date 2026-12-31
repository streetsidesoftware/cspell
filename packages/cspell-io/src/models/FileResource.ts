import type { BufferEncoding, EncodingChain, TextEncoding } from './BufferEncoding.js';
export interface ContentEncodings {
    /**
     * The last encoding that was applied to the content.
     */
    readonly encoding?: BufferEncoding | undefined;

    /**
     * The encodings that were applied before `encoding`, in order, such as `utf8, gzip`.
     *
     * Together, the two fields say how to decode the content.
     */
    readonly encodingChain?: EncodingChain | undefined;
}

export interface FileReference extends ContentEncodings {
    /**
     * The URL of the File
     */
    readonly url: URL;
    /**
     * The filename of the file if known.
     * Useful for `data:` urls.
     */
    readonly baseFilename?: string | undefined;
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
     * The last encoding that was applied to `content`.
     *
     * If it is `undefined`, the last encoding is the one at the end of `encodingChain`. Without either, it is unknown.
     */
    readonly encoding?: BufferEncoding | undefined;
}

export interface TextFileResource extends FileResource {
    /**
     * Get the content as text, without decoding it.
     *
     * - A string is returned as it is, also when it is in `base64` or `hex`.
     * - Bytes are read as text.
     * - Compressed bytes are returned as `base64`.
     *
     * @param encoding - optional encoding of the text. By default, UTF-16 is detected if possible, otherwise it uses
     *   `utf8`.
     */
    getText(encoding?: TextEncoding): string;

    /**
     * Get the decoded content as bytes.
     *
     * If the decoded content is a string, it is returned in UTF-8.
     */
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
}

/**
 * A text file resource that can decode and encode its content.
 */
export interface DecodableTextFileResource extends TextFileResource {
    /**
     * Decode the content into text or data.
     *
     * The encodings of the file resource are decoded first, from the last one to the first. Then the ones in the
     * `encodingChain` parameter are decoded, if it is given.
     *
     * The content of the result is a string if the last step decoded a text encoding, such as `utf8`. Otherwise it is
     * bytes, but a string that needs no decoding stays a string. To get text in an unknown encoding, use `decode()`, and
     * then {@link getText}.
     *
     * Compressed content is recognized, so `gzip` can be left out at the end of a chain. Naming `gzip` for content that
     * isn't compressed is an error.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'aGVsbG8=', encoding: 'base64' });
     * const decoded = await file.decode('utf8');
     * // decoded.content is 'hello'
     *
     * @param encodingChain - optional encodings that the file resource doesn't name, such as `utf8` or `utf8, gzip`.
     * @returns a file resource without encodings. The original isn't changed.
     */
    decode(encodingChain?: EncodingChain): Promise<DecodableTextFileResource>;

    /**
     * Encode the content, for example to store it.
     *
     * Without encodings, a string becomes bytes. It uses the text encoding at the end of the file resource's encodings,
     * or else `utf8`. Bytes stay as they are.
     *
     * With encodings, each one is applied in order:
     *
     * - `gzip` compresses the content.
     * - `base64`, `base64url`, and `hex` turn it into a string.
     * - A text encoding, such as `utf16le`, turns a string into bytes, and converts text that is in another encoding.
     *   Bytes without a known text encoding stay the same. The encoding is only added to `encodingChain`.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'hello' });
     * const encoded = await file.encode('utf8, gzip, base64');
     * // encoded.encodingChain is 'utf8, gzip, base64'
     * // (await encoded.decode()).content is 'hello'
     *
     * @param encodingChain - optional encodings to apply, such as `utf8, gzip, base64`.
     * @returns a file resource with all its encodings in `encodingChain`. The original isn't changed.
     */
    encode(encodingChain?: EncodingChain): Promise<DecodableTextFileResource>;

    /**
     * Create a copy with other values, such as a new URL.
     *
     * Only the values that are given are changed:
     *
     * - A new `url` doesn't change a `baseFilename` that is set. Otherwise, it is the filename in the new `url`.
     * - A new `encoding` or `encodingChain` doesn't convert the content. To convert it, use {@link encode}.
     *
     * An encoding that is given as `undefined` is removed.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'aGVsbG8=' });
     * const labeled = file.with({ encoding: 'base64' });
     * // labeled.content is still 'aGVsbG8='
     *
     * @param change - the values to change.
     * @returns a new file resource, even if nothing changes. The original isn't changed.
     */
    with(change: Partial<FileResource>): DecodableTextFileResource;
}

export type UrlOrFilename = string | URL;

export type UrlOrReference = UrlOrFilename | FileReference;
