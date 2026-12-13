import { describe, expect, test } from 'vitest';

import { isCSpellSettings, isObject } from './guards.js';

describe('guards', () => {
    test.each`
        value        | expected
        ${{}}        | ${true}
        ${{ a: 1 }}  | ${true}
        ${[]}        | ${false}
        ${null}      | ${false}
        ${undefined} | ${false}
        ${'cspell'}  | ${false}
        ${42}        | ${false}
    `('isObject and isCSpellSettings $value', ({ value, expected }) => {
        expect(isObject(value)).toBe(expected);
        expect(isCSpellSettings(value)).toBe(expected);
    });
});
