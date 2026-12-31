import fs from 'node:fs/promises';
import os from 'node:os';
import * as path from 'node:path';

import { describe, expect, test } from 'vitest';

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

    test.each(['metadata', 'content'] as const)(
        'does not reuse stale result after a changed file is skipped (%s)',
        async (cacheStrategy) => {
            const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cspell-cache-'));
            try {
                const file = path.join(tmpDir, 'a.md');
                const cacheLocation = path.join(tmpDir, '.cspellcache');
                const settings: CreateCacheSettings = {
                    cacheLocation,
                    cacheStrategy,
                    version: '5.20',
                    cacheFormat: 'universal',
                };

                await fs.writeFile(file, 'plain words\n');
                const run1 = await createDiskFileDataCache<{ count: number }>(settings);
                expect(await run1.get(file)).toBeUndefined();
                await run1.set(file, { count: 0 }, []);
                await run1.reconcile();

                // Change the file, then simulate a run that skips it without calling set().
                await fs.writeFile(file, 'plain wordz qqxzt\n');
                const run2 = await createDiskFileDataCache<{ count: number }>(settings);
                expect(await run2.get(file)).toBeUndefined();
                await run2.reconcile();

                // Next run must not return the old cached result.
                const run3 = await createDiskFileDataCache<{ count: number }>(settings);
                expect(await run3.get(file)).toBeUndefined();
            } finally {
                await fs.rm(tmpDir, { recursive: true, force: true });
            }
        },
    );
});

function cco(): CreateCacheSettings {
    const cacheLocation = path.resolve(process.cwd(), '.cspellcache');
    return { cacheLocation, cacheStrategy: 'content', version: '5.20', cacheFormat: 'universal' };
}
