import type { LintFileResult } from '../../reporters/index.js';
import type { FileDataCache } from '../../util/cache/index.js';
import { createDiskFileDataCache, createNoOpFileDataCache } from '../../util/cache/index.js';
import type { CachedLintResult } from './cachedLintResult.js';
import { fromCachedLintResult, toCachedLintResult } from './cachedLintResult.js';
import type { LintCacheSettings } from './cacheSettings.js';

export interface CSpellLintResultCache {
    /**
     * Retrieve cached lint results for a given file name, if present in the cache.
     */
    getCachedLintResults(filename: string): Promise<LintFileResult | undefined>;
    /**
     * Set the cached lint results.
     */
    setCachedLintResults(result: LintFileResult, dependsUponFiles: string[]): Promise<void>;
    /**
     * Persists the in-memory cache to disk.
     */
    reconcile(): Promise<void>;
    reset(): Promise<void>;
}

/**
 * Creates the lint result cache: on disk when `useCache` is set, otherwise one that stores nothing.
 */
export async function createLintResultCache(settings: LintCacheSettings): Promise<CSpellLintResultCache> {
    const cache = settings.useCache
        ? await createDiskFileDataCache<CachedLintResult>(settings)
        : createNoOpFileDataCache<CachedLintResult>();
    return lintResultCache(cache);
}

function lintResultCache(cache: FileDataCache<CachedLintResult>): CSpellLintResultCache {
    return {
        getCachedLintResults: async (filename) => {
            const data = await cache.get(filename);
            return data && fromCachedLintResult(filename, data);
        },
        setCachedLintResults: (result, dependsUponFiles) =>
            cache.set(result.fileInfo.filename, toCachedLintResult(result), dependsUponFiles),
        reconcile: () => cache.reconcile(),
        reset: () => cache.reset(),
    };
}
