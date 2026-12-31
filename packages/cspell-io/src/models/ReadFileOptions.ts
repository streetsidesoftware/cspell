import type { EncodingChain } from './BufferEncoding.js';

export interface ReadFileOptions {
    signal?: AbortSignal;
    /**
     * The known encodings of the content, such as `utf8` or `utf8, gzip`.
     *
     * A named encoding is always used, even if the content looks different. Leave out any that aren't known.
     */
    encoding?: EncodingChain | undefined;
}

export type ReadFileOptionsOrEncoding = ReadFileOptions | EncodingChain;
