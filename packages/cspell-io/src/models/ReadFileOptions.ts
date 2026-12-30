import type { EncodingChain } from './BufferEncoding.js';

export interface ReadFileOptions {
    signal?: AbortSignal;
    /**
     * What you know about how the content is encoded, such as `utf8` or `utf8, gzip`.
     *
     * An encoding that you name is always used, even if the content looks different. Leave out what you don't know.
     */
    encoding?: EncodingChain | undefined;
    /**
     * Decode the content.
     *
     * If it is `false`, the content is exactly as it is stored. The `encoding` of the file then says what is known about
     * how to decode it.
     *
     * @default true
     */
    decode?: boolean | undefined;
}

export type ReadFileOptionsOrEncoding = ReadFileOptions | EncodingChain;
