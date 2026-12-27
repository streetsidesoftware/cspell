import type { ReadFileOptions, ReadFileOptionsOrEncoding } from '../models/FileResource.js';

export function toReadFileOptions(options?: ReadFileOptionsOrEncoding): ReadFileOptions | undefined {
    if (!options) return options;
    if (typeof options === 'string') {
        return { encoding: options };
    }
    return options;
}
