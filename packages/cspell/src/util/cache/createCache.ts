import { toFileURL } from '@cspell/url';

import { createDiskCache } from './DiskCache.js';
import type { FileDataCache } from './FileDataCache.js';
import { NoOpFileDataCache } from './NoOpFileDataCache.js';

export interface CreateCacheSettings {
    /**
     * The absolute path of the cache file.
     */
    cacheLocation: string;

    /**
     * How a file's change is detected:
     * - `content`: a hash of the file's content.
     * - `metadata`: the file's size and modification time.
     */
    cacheStrategy: 'content' | 'metadata';

    /**
     * How file paths are stored:
     * - `universal`: relative to the cache file, so the cache can be shared.
     * - `legacy`: absolute.
     */
    cacheFormat: 'universal' | 'legacy';

    /**
     * An entry is only reused when its version matches exactly.
     */
    version: string;

    /**
     * When true, causes the cache to be reset, removing any entries
     * or cache files.
     */
    reset?: true;

    /**
     * A value from the caller, stored with each entry. An entry is only reused when its tag matches exactly.
     * `undefined` when the caller has none.
     */
    contextTag?: string | undefined;
}

/**
 * Creates a cache that stores each file's data on disk.
 */
export async function createDiskFileDataCache<T extends object>(
    options: CreateCacheSettings,
): Promise<FileDataCache<T>> {
    const { cacheLocation, cacheStrategy, reset, version } = options;
    const location = toFileURL(cacheLocation);
    const useChecksum = cacheStrategy === 'content';
    const useUniversal = options.cacheFormat === 'universal';
    const cache = await createDiskCache<T>(location, useChecksum, version, useUniversal, options.contextTag);
    if (reset) {
        await cache.reset();
    }
    return cache;
}

/**
 * Creates a cache that stores nothing.
 */
export function createNoOpFileDataCache<T>(): FileDataCache<T> {
    return new NoOpFileDataCache<T>();
}
