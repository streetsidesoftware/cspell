import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { afterEach, describe, expect, test, vi } from 'vitest';

import type { FileDataCache } from '../../file-metadata-cache/index.js';
import { createDiskFileDataCache } from '../../file-metadata-cache/index.js';
import type { LintFileResult } from '../../reporters/index.js';
import { extractContext } from '../../util/extractContext.js';
import type { LintCacheSettings } from './cacheSettings.js';
import { createLintResultCache } from './lintResultCache.js';

vi.mock(import('../../file-metadata-cache/index.js'), async (importOriginal) => ({
    ...(await importOriginal()),
    createDiskFileDataCache: vi.fn(),
}));

const mockCreateDiskFileDataCache = vi.mocked(createDiskFileDataCache);

// The checked document is this test file.
// It doesn't change, so a cache hit can read its lines from it.
const filename = fileURLToPath(import.meta.url);
const documentText = readFileSync(filename, 'utf8');
const offset = documentText.indexOf('readFileSync');
const lineOffset = documentText.lastIndexOf('\n', offset) + 1;
const line = { text: documentText.slice(lineOffset, documentText.indexOf('\n', offset) + 1), offset: lineOffset };
const row = documentText.slice(0, lineOffset).split('\n').length;
const issue = { text: 'readFileSync', offset, row, col: offset - lineOffset + 1, line };

const result: LintFileResult = {
    fileInfo: { filename, text: documentText },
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
        const cache = await createLintResultCache(settings(false), 0);

        await cache.setCachedLintResults(result, []);

        expect(await cache.getCachedLintResults(filename)).toBeUndefined();
        expect(mockCreateDiskFileDataCache).not.toHaveBeenCalled();
    });

    test('uses the disk cache when caching is enabled', async () => {
        const store = mockDiskCache();
        const lintSettings = settings(true);
        const cache = await createLintResultCache(lintSettings, 0);

        await cache.setCachedLintResults(result, ['cspell.json']);

        expect(mockCreateDiskFileDataCache).toHaveBeenCalledWith(lintSettings);
        expect(store.set).toHaveBeenCalledWith(filename, expect.any(Object), ['cspell.json']);
    });

    test('stores the result without what the file still holds', async () => {
        const store = mockDiskCache();
        const cache = await createLintResultCache(settings(true), 0);

        await cache.setCachedLintResults(result, []);

        expect(store.data.get(filename)).toEqual({
            processed: true,
            issues: [{ text: issue.text, offset, row, line: { offset: lineOffset, length: line.text.length } }],
            errors: 1,
            configErrors: 0,
            reportIssueOptions: { validateDirectives: true },
        });
    });

    test('returns a stored result, with its lines read from the unchanged file', async () => {
        mockDiskCache();
        const cache = await createLintResultCache(settings(true), 0);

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

    test('adds the context the run shows', async () => {
        mockDiskCache();
        const cache = await createLintResultCache(settings(true), 20);

        await cache.setCachedLintResults(result, []);
        const cachedResult = await cache.getCachedLintResults(filename);

        expect(cachedResult?.issues[0].context).toEqual(extractContext(issue, 20));
    });

    test('returns undefined when nothing is stored', async () => {
        mockDiskCache();
        const cache = await createLintResultCache(settings(true), 0);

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
