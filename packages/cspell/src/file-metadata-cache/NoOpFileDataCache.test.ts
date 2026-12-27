import { describe, expect, test } from 'vitest';

import type { FileDataCache } from './FileDataCache.js';
import { NoOpFileDataCache } from './NoOpFileDataCache.js';

describe('NoOpFileDataCache', () => {
    test('stores nothing', async () => {
        const cache: FileDataCache<{ value: number }> = new NoOpFileDataCache();

        await expect(cache.set('file', { value: 1 }, [])).resolves.toBeUndefined();

        expect(await cache.get('file')).toBeUndefined();
    });

    test('reconcile and reset resolve', async () => {
        const cache = new NoOpFileDataCache();

        await expect(cache.reconcile()).resolves.toBeUndefined();
        await expect(cache.reset()).resolves.toBeUndefined();
    });
});
