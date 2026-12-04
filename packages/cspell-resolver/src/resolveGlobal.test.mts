import { afterEach, describe, expect, test, vi } from 'vitest';

import { findGlobalPaths } from './globalPaths.js';
import { resolveGlobal } from './resolveGlobal.mjs';

describe('resolveGlobal', () => {
    test('a module that is not installed globally', () => {
        expect(resolveGlobal('cspell-resolver-not-a-real-module')).toBeUndefined();
    });
});

describe('findGlobalPaths', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test.each`
        state        | expected
        ${'granted'} | ${[expect.any(String), expect.any(String)]}
        ${'prompt'}  | ${[]}
        ${'denied'}  | ${[]}
    `('Deno permission $state', ({ state, expected }) => {
        const querySync = vi.fn(() => ({ state }));
        vi.stubGlobal('Deno', { permissions: { querySync } });
        expect(findGlobalPaths()).toEqual(expected);
        expect(querySync).toHaveBeenCalledWith({ name: 'env' });
    });
});

describe('Validate global-directory assumptions', () => {
    test('findGlobalPaths loads it and gets the npm and yarn package folders', () => {
        expect(findGlobalPaths()).toEqual([expect.any(String), expect.any(String)]);
    });
});

// cspell:ignore unstub
