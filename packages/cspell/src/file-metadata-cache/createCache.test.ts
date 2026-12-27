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
});

function cco(): CreateCacheSettings {
    const cacheLocation = path.resolve(process.cwd(), '.cspellcache');
    return { cacheLocation, cacheStrategy: 'content', version: '5.20', cacheFormat: 'universal' };
}
