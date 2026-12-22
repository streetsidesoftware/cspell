import fs from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Mock } from 'vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { DiskCache, DiskCacheMeta } from './DiskCache.js';
import { __testing__, createDiskCache, normalizePath } from './DiskCache.js';
import { createFromFile } from './file-entry-cache/index.js';

const { calcVersion } = __testing__;

vi.mock('./file-entry-cache/index.js', () => ({
    createFromFile: vi.fn().mockReturnValue(
        Promise.resolve({
            getFileDescriptor: vi.fn(),
            reconcile: vi.fn(),
            destroy: vi.fn(() => Promise.resolve()),
        }),
    ),
}));

const mockCreateFileEntryCache = vi.mocked(createFromFile);

interface TestData {
    count: number;
    words?: string[];
}

const DATA: TestData = { count: 0 };

const urlCSpellReadme =
    'https://raw.githubusercontent.com/streetsidesoftware/vscode-spell-checker/refs/heads/main/README.md';

describe('DiskCache', () => {
    let diskCache: DiskCache<TestData>;
    let _fileEntryCache: Promise<{
        getFileDescriptor: Mock;
        reconcile: Mock;
        destroy: Mock;
    }>;

    function getFileEntryCache(): Promise<{
        getFileDescriptor: Mock;
        reconcile: Mock;
        destroy: Mock;
    }> {
        return _fileEntryCache;
    }

    beforeEach(async () => {
        diskCache = await createDiskCache<TestData>(pathToFileURL('.foobar'), false, 'version', false);
        _fileEntryCache = mockCreateFileEntryCache.mock.results[0].value;
    });

    describe('constructor', () => {
        test('creates file-entry-cache in specified location', () => {
            expect(mockCreateFileEntryCache).toHaveBeenCalledTimes(1);
            expect(mockCreateFileEntryCache).toHaveBeenCalledWith(pathToFileURL('.foobar'), false, undefined);
        });
    });

    describe('get', () => {
        test('returns undefined for not found files', async () => {
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue({ notFound: true });
            expect(await diskCache.get('file')).toEqual(undefined);
        });

        test('returns undefined for changed files', async () => {
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue({ changed: true });
            expect(await diskCache.get('file')).toEqual(undefined);
        });

        test('returns cached data', async () => {
            const data = { count: 10, words: ['example'] };
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(entry(data));

            expect(await diskCache.get('file')).toEqual(data);
        });

        test('with failed dependencies', async () => {
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(entry(DATA, ['fileA', 'fileB']));

            expect(await diskCache.get('file')).toBeUndefined();
            expect(await diskCache.get('file')).toBeUndefined();
        });
    });

    describe('context tag', () => {
        const contextTag = 'tag-a';

        async function createCacheWithTag(tag: string | undefined) {
            const cache = await createDiskCache<TestData>(pathToFileURL('.foobar'), false, 'version', false, tag);
            const fileEntryCache = await mockCreateFileEntryCache.mock.results.at(-1)?.value;
            return { cache, fileEntryCache };
        }

        test('the version marker matches existing cache files', () => {
            expect(calcVersion('9.2')).toBe('9.2-1-v|r|d');
        });

        test.each`
            cacheTag      | entryTag      | expected
            ${undefined}  | ${undefined}  | ${true}
            ${contextTag} | ${contextTag} | ${true}
            ${contextTag} | ${undefined}  | ${false}
            ${undefined}  | ${contextTag} | ${false}
            ${contextTag} | ${'tag-b'}    | ${false}
        `('cache tag $cacheTag, entry tag $entryTag, reused: $expected', async ({ cacheTag, entryTag, expected }) => {
            const { cache, fileEntryCache } = await createCacheWithTag(cacheTag);
            fileEntryCache.getFileDescriptor.mockReturnValue(entry(DATA, [], 100, entryTag));

            expect(!!(await cache.get('file'))).toBe(expected);
        });

        test.each`
            cacheTag
            ${undefined}
            ${contextTag}
        `('writes the tag $cacheTag only when set', async ({ cacheTag }) => {
            const { cache, fileEntryCache } = await createCacheWithTag(cacheTag);
            const descriptor: { meta: DiskCacheMeta<TestData> } = { meta: { size: 0 } };
            fileEntryCache.getFileDescriptor.mockReturnValue(descriptor);

            await cache.set('file', DATA, []);

            expect(descriptor.meta?.data && 'o' in descriptor.meta.data).toBe(!!cacheTag);
            expect(descriptor.meta?.data?.o).toBe(cacheTag);
        });
    });

    describe('set', () => {
        test('skips not found files', async () => {
            const descriptor = { notFound: true, meta: { data: undefined } };
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(descriptor);
            await diskCache.set('some-file', DATA, []);

            expect(descriptor.meta.data).toBeUndefined();
        });

        test('writes data and version to cache', async () => {
            const descriptor: { meta: DiskCacheMeta<TestData> } = { meta: { size: 0 } };
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(descriptor);

            const data = { count: 1, words: ['example'] };
            await diskCache.set('some-file', data, []);

            expect(fileEntryCache.getFileDescriptor).toHaveBeenCalledWith('some-file');
            expect(descriptor.meta?.data).toEqual({ v: calcVersion('version'), r: data, d: [] });
        });

        test('handles remote dependencies', { timeout: 60_000 }, async () => {
            const descriptor: { meta: DiskCacheMeta<TestData> } = { meta: { size: 0 } };
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(descriptor);

            await diskCache.set('some-file', DATA, [urlCSpellReadme, import.meta.url]);

            expect(fileEntryCache.getFileDescriptor).toHaveBeenCalledWith('some-file');
            expect(descriptor.meta?.data?.r).toEqual(DATA);
            expect(descriptor.meta?.data?.d?.map((d) => d.f)).toEqual([
                normalizePath(fileURLToPath(import.meta.url)),
                urlCSpellReadme,
            ]);
        });
    });

    describe('a dependency that holds ${env:NAME}', () => {
        afterEach(() => {
            vi.restoreAllMocks();
        });

        test.each`
            file                                                          | useUniversalCache
            ${'${env:DIR}/words.txt'}                                     | ${false}
            ${'${env:DIR}/words.txt'}                                     | ${true}
            ${'./${env:DIR}/../words.txt'}                                | ${true}
            ${fileURLToPath(import.meta.url) + '${env:DIR}/../words.txt'} | ${false}
            ${fileURLToPath(import.meta.url) + '${env:DIR}/../words.txt'} | ${true}
            ${'https://example.com/${env:DIR}.txt'}                       | ${false}
        `('is not looked up, and the data is reused $file $useUniversalCache', async ({ file, useUniversalCache }) => {
            const readFile = vi.spyOn(fs, 'readFile');
            const fetch = vi.spyOn(globalThis, 'fetch');
            const descriptor = { notFound: false, changed: false, meta: {} };
            const location = pathToFileURL('.foobar');
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(descriptor);

            const writer = await createDiskCache<TestData>(location, false, 'version', useUniversalCache);
            await writer.set('some-file', DATA, [file]);
            // A new cache has no dependencies in memory, like the next run.
            const reader = await createDiskCache<TestData>(location, false, 'version', useUniversalCache);

            expect(await reader.get('some-file')).toEqual(DATA);
            expect(readFile).not.toHaveBeenCalled();
            expect(fetch).not.toHaveBeenCalled();
        });
    });

    describe('reconcile', () => {
        test('call cache.reconcile()', async () => {
            diskCache.reconcile();
            const fileEntryCache = await getFileEntryCache();
            expect(fileEntryCache.reconcile).toHaveBeenCalledTimes(1);
        });
    });

    describe('reset', () => {
        test('resets', async () => {
            await diskCache.reset();
            const fileEntryCache = await getFileEntryCache();
            expect(fileEntryCache.destroy).toHaveBeenCalledTimes(1);
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });
});

describe('getDependencyForUrl', () => {
    test('getDependencyForUrl', { timeout: 60_000 }, async () => {
        const url = urlCSpellReadme;
        const dep = await __testing__.getDependencyForUrl(url);
        expect(dep).toEqual({
            f: url,
            h: expect.any(String),
        });
    });
});

function entry(
    result: TestData,
    dependencies: string[] = [],
    size = 100,
    contextTag?: string,
): { meta: DiskCacheMeta<TestData> } {
    return {
        meta: {
            size,
            data: {
                r: result,
                d: dependencies.map((f) => ({ f, h: 'hash' })),
                v: calcVersion('version'),
                ...(contextTag ? { o: contextTag } : {}),
            },
        },
    };
}
