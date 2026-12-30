import type { EncodingChain } from './BufferEncoding.js';

export interface ReadFileOptions {
    signal?: AbortSignal;
    /**
     * The known encodings of the content, such as `utf8` or `utf8, gzip`.
     *
     * A named encoding is always used, even if the content looks different. Leave out any that aren't known.
     */
    encoding?: EncodingChain | undefined;
    /**
     * Whether to decode the content.
     *
     * - `true`: the content is decoded, and the file has no `encoding`.
     * - `false`: the content is exactly as it is stored. The `encoding` of the file says what is known about how to
     *   decode it.
     *
     * @default true
     */
    decode?: boolean | undefined;
}

export type ReadFileOptionsOrEncoding = ReadFileOptions | EncodingChain;
