import type { Issue } from '@cspell/cspell-types';
import { toFileURL } from '@cspell/url';

import type { LintFileResult } from '../../reporters/index.js';
import type { FileDataCache } from '../../util/cache/index.js';
import { createDiskFileDataCache, createNoOpFileDataCache } from '../../util/cache/index.js';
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
 * The part of a lint result that is stored.
 * Issues are stored without a location: they take the location of the file being checked.
 */
interface CachedFileResult extends Pick<
    LintFileResult,
    'processed' | 'errors' | 'configErrors' | 'reportIssueOptions'
> {
    issues: Omit<Issue, 'uri'>[];
}

/**
 * Creates the lint result cache: on disk when `useCache` is set, otherwise one that stores nothing.
 */
export async function createLintResultCache(settings: LintCacheSettings): Promise<CSpellLintResultCache> {
    const cache = settings.useCache
        ? await createDiskFileDataCache<CachedFileResult>(settings)
        : createNoOpFileDataCache<CachedFileResult>();
    return lintResultCache(cache);
}

function lintResultCache(cache: FileDataCache<CachedFileResult>): CSpellLintResultCache {
    return {
        getCachedLintResults: async (filename) => {
            const data = await cache.get(filename);
            return data && fromCachedResult(filename, data);
        },
        setCachedLintResults: (result, dependsUponFiles) =>
            cache.set(result.fileInfo.filename, toCachedResult(result), dependsUponFiles),
        reconcile: () => cache.reconcile(),
        reset: () => cache.reset(),
    };
}

function toCachedResult(result: LintFileResult): CachedFileResult {
    const { processed, errors, configErrors, reportIssueOptions } = result;
    // The entry already belongs to this file, and an absolute location would expose the creator's folders.
    const issues = result.issues.map(({ uri: _, ...issue }) => issue);
    return { issues, processed, errors, configErrors, reportIssueOptions };
}

function fromCachedResult(filename: string, data: CachedFileResult): LintFileResult {
    const uri = toFileURL(filename).href;
    return {
        ...data,
        issues: data.issues.map((issue) => ({ ...issue, uri })),
        fileInfo: { filename },
        elapsedTimeMs: undefined,
        cached: true,
    };
}
