import { describe, expect, test } from 'vitest';

import { findGlobalPaths } from './globalPaths.js';
import { resolveGlobal } from './resolveGlobal.mjs';

describe('resolveGlobal', () => {
    test('a module that is not installed globally', () => {
        expect(resolveGlobal('cspell-resolver-not-a-real-module')).toBeUndefined();
    });
});

describe('Validate global-directory assumptions', () => {
    test('findGlobalPaths loads it and gets the npm and yarn package folders', () => {
        expect(findGlobalPaths()).toEqual([expect.any(String), expect.any(String)]);
    });
});
