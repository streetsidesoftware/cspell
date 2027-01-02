import fs from 'node:fs/promises';
import * as path from 'node:path';

import { afterAll, beforeEach, describe, expect, test } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import type { CreateCacheSettings } from './createCache.js';
import { createDiskFileDataCache, createNoOpFileDataCache } from './createCache.js';
import { DiskCache } from './DiskCache.js';
import { NoOpFileDataCache } from './NoOpFileDataCache.js';

describe('Validate createCache', () => {
    test('createDiskFileDataCache', async () => {
        const cache = await createDiskFileDataCache(cco());
        expect(cache).toBeInstanceOf(DiskCache);
    });

    test('createNoOpFileDataCache', () => {
        expect(createNoOpFileDataCache()).toBeInstanceOf(NoOpFileDataCache);
    });
});

describe.each(['metadata', 'content'] as const)('cache entries on disk, strategy %s', (cacheStrategy) => {
    let folder = '';
    let file = '';
    let settings: CreateCacheSettings;

    beforeEach(async () => {
        folder = await createTempFolder(import.meta.url, cacheStrategy);
        file = path.join(folder, 'doc.md');
        const cacheLocation = path.join(folder, '.cspellcache');
        settings = { cacheLocation, cacheStrategy, version: '5.20', cacheFormat: 'universal' };
        await fs.writeFile(file, 'first\n');
    });

    afterAll(async () => {
        await fs.rm(folder, { recursive: true, force: true });
    });

    test('does not reuse data set after the file was edited', async () => {
        const cache = await createDiskFileDataCache<{ count: number }>(settings);
        expect(await cache.get(file)).toBeUndefined();
        await fs.writeFile(file, 'second version\n');
        await cache.set(file, { count: 1 }, []);
        await cache.reconcile();

        const nextCache = await createDiskFileDataCache<{ count: number }>(settings);
        expect(await nextCache.get(file)).toBeUndefined();
    });

    test('leaves the entry of a changed file as it is when no data is set', async () => {
        const cache = await createDiskFileDataCache<{ count: number }>(settings);
        await cache.get(file);
        await cache.set(file, { count: 1 }, []);
        await cache.reconcile();
        const savedCache = await fs.readFile(settings.cacheLocation, 'utf8');

        await fs.writeFile(file, 'second version\n');
        const nextCache = await createDiskFileDataCache<{ count: number }>(settings);
        expect(await nextCache.get(file)).toBeUndefined();
        await nextCache.reconcile();

        expect(await fs.readFile(settings.cacheLocation, 'utf8')).toBe(savedCache);
    });

    test('has no entry for a new file when no data is set', async () => {
        const cache = await createDiskFileDataCache<{ count: number }>(settings);
        expect(await cache.get(file)).toBeUndefined();
        await cache.reconcile();

        expect(await fs.readFile(settings.cacheLocation, 'utf8')).not.toContain('doc.md');
    });

    test('ignores data for a file that is not found', async () => {
        await fs.rm(file);
        const cache = await createDiskFileDataCache<{ count: number }>(settings);
        expect(await cache.get(file)).toBeUndefined();
        await cache.set(file, { count: 1 }, []);
        await cache.reconcile();

        expect(await fs.readFile(settings.cacheLocation, 'utf8')).not.toContain('doc.md');
    });

    test('does not save a file that was deleted', async () => {
        const cache = await createDiskFileDataCache<{ count: number }>(settings);
        await cache.get(file);
        await cache.set(file, { count: 1 }, []);
        await cache.reconcile();
        expect(await fs.readFile(settings.cacheLocation, 'utf8')).toContain('doc.md');

        const nextCache = await createDiskFileDataCache<{ count: number }>(settings);
        expect(await nextCache.get(file)).toEqual({ count: 1 });
        await fs.rm(file);
        await nextCache.reconcile();
        expect(await fs.readFile(settings.cacheLocation, 'utf8')).not.toContain('doc.md');
    });
});

function cco(): CreateCacheSettings {
    const cacheLocation = path.resolve(process.cwd(), '.cspellcache');
    return { cacheLocation, cacheStrategy: 'content', version: '5.20', cacheFormat: 'universal' };
}
