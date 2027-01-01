import { fileURLToPath, pathToFileURL } from 'node:url';

import { startTestHttpServer, unreachableUrl } from '@internal/test-http-server';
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
            setData: vi.fn(),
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

describe('DiskCache', () => {
    let diskCache: DiskCache<TestData>;
    let _fileEntryCache: Promise<{
        getFileDescriptor: Mock;
        setData: Mock;
        reconcile: Mock;
        destroy: Mock;
    }>;

    function getFileEntryCache(): Promise<{
        getFileDescriptor: Mock;
        setData: Mock;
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

            await cache.set('file', DATA, []);

            const tag = cacheTag ? { o: cacheTag } : {};
            expect(fileEntryCache.setData.mock.lastCall).toStrictEqual([
                'file',
                { v: calcVersion('version'), r: DATA, d: [], ...tag },
            ]);
        });
    });

    describe('set', () => {
        test('writes data and version to cache', async () => {
            const fileEntryCache = await getFileEntryCache();

            const data = { count: 1, words: ['example'] };
            await diskCache.set('some-file', data, []);

            const expected = { v: calcVersion('version'), r: data, d: [] };
            expect(fileEntryCache.setData).toHaveBeenCalledWith('some-file', expected);
        });

        test('shares equal data between files', async () => {
            const loaded = entry({ count: 1, words: ['example'] });
            const fileEntryCache = await getFileEntryCache();
            fileEntryCache.getFileDescriptor.mockReturnValue(loaded);

            await diskCache.get('loaded');
            await diskCache.set('fileA', { count: 1, words: ['example'] }, []);
            await diskCache.set('fileB', { count: 1, words: ['example'] }, []);
            await diskCache.set('different', { count: 1, words: ['other'] }, []);

            const [fileA, fileB, different] = fileEntryCache.setData.mock.calls.map(([, data]) => data);
            expect(fileA.r).toBe(loaded.meta?.data?.r);
            expect(fileB).toBe(fileA);
            expect(different.r).toEqual({ count: 1, words: ['other'] });
        });

        test('handles remote dependencies', async () => {
            await using server = await startTestHttpServer({ '/words.txt': { headers: { etag: '"words"' } } });
            const { href } = server.url('/words.txt');
            const fileEntryCache = await getFileEntryCache();

            await diskCache.set('some-file', DATA, [href, import.meta.url]);

            expect(fileEntryCache.setData).toHaveBeenCalledWith('some-file', {
                v: calcVersion('version'),
                r: DATA,
                d: [
                    { f: normalizePath(fileURLToPath(import.meta.url)), h: expect.any(String) },
                    { f: href, h: '"words"' },
                ],
            });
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
    const date = 'Sun, 27 Dec 2026 12:00:00 GMT';

    test.each`
        headers                                                             | expected
        ${{ etag: '"abc"', 'last-modified': date, 'content-length': '12' }} | ${'"abc"'}
        ${{ 'last-modified': date, 'content-length': '12' }}                | ${date}
        ${{ 'content-length': '12' }}                                       | ${'12'}
        ${{}}                                                               | ${''}
    `('uses the first of etag, last-modified and content-length: $headers', async ({ headers, expected }) => {
        await using server = await startTestHttpServer({ '/words.txt': { headers } });
        const url = server.url('/words.txt');
        expect(await __testing__.getDependencyForUrl(url)).toEqual({ f: url.href, h: expected });
    });

    test('has an empty hash when the server cannot be reached', async () => {
        const dep = await __testing__.getDependencyForUrl(unreachableUrl);
        expect(dep).toEqual({ f: unreachableUrl.href, h: '' });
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
