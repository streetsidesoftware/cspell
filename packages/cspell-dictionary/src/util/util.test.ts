import { describe, expect, test } from 'vitest';

import { isDefined, sourceUrl } from './util.js';

describe('Validate util', () => {
    test.each`
        value        | expected
        ${undefined} | ${false}
        ${0}         | ${true}
        ${false}     | ${true}
        ${''}        | ${true}
        ${null}      | ${true}
    `('isDefined', ({ value, expected }) => {
        expect(isDefined(value)).toBe(expected);
    });

    test('sourceUrl returns a URL source', () => {
        const url = new URL('https://example.com/words.txt');
        expect(sourceUrl(url)).toBe(url);
    });

    test.each([
        ['a string', 'https://example.com/words.txt'],
        ['an object that only looks like a URL', { href: 'https://example.com/words.txt' } as unknown as URL],
        ['undefined', undefined],
    ])('sourceUrl returns undefined for %s', (_case, source) => {
        expect(sourceUrl(source)).toBeUndefined();
    });
});
