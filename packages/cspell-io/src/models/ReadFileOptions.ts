import type { BufferEncoding } from './BufferEncoding.js';

export interface ReadFileOptions {
    signal?: AbortSignal;
    /**
     * The encoding of the file.
     */
    encoding?: BufferEncoding | undefined;
}

export type ReadFileOptionsOrEncoding = ReadFileOptions | BufferEncoding;
