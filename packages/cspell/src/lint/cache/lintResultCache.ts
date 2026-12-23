import type { FileDataCache } from '../../file-metadata-cache/index.js';
import { createDiskFileDataCache, createNoOpFileDataCache } from '../../file-metadata-cache/index.js';
import type { LintFileResult } from '../../reporters/index.js';
import { readFileInfo } from '../../util/fileHelper.js';
import type { CachedLintResult } from './cachedLintResult.js';
import { fromCachedLintResult, needsDocumentText, toCachedLintResult } from './cachedLintResult.js';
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
 * @param showContext - the run's number of characters of context to show on each side of an issue, `0` for none.
 */
export async function createLintResultCache(
    settings: LintCacheSettings,
    showContext: number,
): Promise<CSpellLintResultCache> {
    const cache = settings.useCache
        ? await createDiskFileDataCache<CachedLintResult>(settings)
        : createNoOpFileDataCache<CachedLintResult>();
    return lintResultCache(cache, showContext);
}

function lintResultCache(cache: FileDataCache<CachedLintResult>, showContext: number): CSpellLintResultCache {
    return {
        getCachedLintResults: async (filename) => {
            const data = await cache.get(filename);
            if (!data) return undefined;
            // The file is unchanged, so it still holds the text of the lines that were left out.
            const documentText = needsDocumentText(data) ? (await readFileInfo(filename)).text : '';
            return fromCachedLintResult(filename, data, documentText, showContext);
        },
        setCachedLintResults: (result, dependsUponFiles) =>
            cache.set(result.fileInfo.filename, toCachedLintResult(result), dependsUponFiles),
        reconcile: () => cache.reconcile(),
        reset: () => cache.reset(),
    };
}
