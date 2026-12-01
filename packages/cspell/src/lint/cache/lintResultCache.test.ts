import { fileURLToPath, pathToFileURL } from 'node:url';

import { afterEach, describe, expect, test, vi } from 'vitest';

import type { LintFileResult } from '../../reporters/index.js';
import type { FileDataCache } from '../../util/cache/index.js';
import { createDiskFileDataCache } from '../../util/cache/index.js';
import type { LintCacheSettings } from './cacheSettings.js';
import { createLintResultCache } from './lintResultCache.js';

vi.mock(import('../../util/cache/index.js'), async (importOriginal) => ({
    ...(await importOriginal()),
    createDiskFileDataCache: vi.fn(),
}));

const mockCreateDiskFileDataCache = vi.mocked(createDiskFileDataCache);

const filename = fileURLToPath(new URL('doc.md', import.meta.url));
const issue = { text: 'example', offset: 14, row: 1, col: 15, line: { text: '', offset: 0 } };

const result: LintFileResult = {
    fileInfo: { filename, text: 'The text of the file.' },
    processed: true,
    issues: [{ ...issue, uri: pathToFileURL(filename).href }],
    errors: 1,
    configErrors: 0,
    elapsedTimeMs: 100,
    perf: { totalTimeMs: 90 },
    reportIssueOptions: { validateDirectives: true },
    reportItems: [],
};

describe('createLintResultCache', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('stores nothing when caching is disabled', async () => {
        const cache = await createLintResultCache(settings(false));

        await cache.setCachedLintResults(result, []);

        expect(await cache.getCachedLintResults(filename)).toBeUndefined();
        expect(mockCreateDiskFileDataCache).not.toHaveBeenCalled();
    });

    test('uses the disk cache when caching is enabled', async () => {
        const store = mockDiskCache();
        const lintSettings = settings(true);
        const cache = await createLintResultCache(lintSettings);

        await cache.setCachedLintResults(result, ['cspell.json']);

        expect(mockCreateDiskFileDataCache).toHaveBeenCalledWith(lintSettings);
        expect(store.set).toHaveBeenCalledWith(filename, expect.any(Object), ['cspell.json']);
    });

    test('stores the result without the location of its issues', async () => {
        const store = mockDiskCache();
        const cache = await createLintResultCache(settings(true));

        await cache.setCachedLintResults(result, []);

        expect(store.data.get(filename)).toEqual({
            processed: true,
            issues: [issue],
            errors: 1,
            configErrors: 0,
            reportIssueOptions: { validateDirectives: true },
        });
    });

    test('returns a stored result at the location of the file', async () => {
        mockDiskCache();
        const cache = await createLintResultCache(settings(true));

        await cache.setCachedLintResults(result, []);

        expect(await cache.getCachedLintResults(filename)).toEqual({
            fileInfo: { filename },
            processed: true,
            issues: [{ ...issue, uri: pathToFileURL(filename).href }],
            errors: 1,
            configErrors: 0,
            reportIssueOptions: { validateDirectives: true },
            elapsedTimeMs: undefined,
            cached: true,
        });
    });

    test('returns undefined when nothing is stored', async () => {
        mockDiskCache();
        const cache = await createLintResultCache(settings(true));

        expect(await cache.getCachedLintResults(filename)).toBeUndefined();
    });
});

function settings(useCache: boolean): LintCacheSettings {
    return {
        useCache,
        cacheLocation: '.cspellcache',
        cacheStrategy: 'content',
        cacheFormat: 'universal',
        version: '1.0',
    };
}

function mockDiskCache() {
    const data = new Map<string, unknown>();
    const cache = {
        data,
        get: vi.fn((file: string) => Promise.resolve(data.get(file))),
        set: vi.fn((file: string, value: unknown) => {
            data.set(file, value);
            return Promise.resolve();
        }),
        reconcile: vi.fn(() => Promise.resolve()),
        reset: vi.fn(() => Promise.resolve()),
    };
    mockCreateDiskFileDataCache.mockResolvedValue(cache as FileDataCache<object>);
    return cache;
}
