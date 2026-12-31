import type { EncodingChain, ReadFileOptions } from '../models/index.js';

export function toReadFileOptions<T extends ReadFileOptions>(
    options?: T | EncodingChain,
): T | ReadFileOptions | undefined {
    if (!options) return options;
    if (typeof options === 'string') {
        return { encoding: options };
    }
    return options;
}
