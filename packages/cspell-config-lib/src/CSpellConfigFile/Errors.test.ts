import { inspect } from 'node:util';

import { describe, expect, test } from 'vitest';

import { assertParsed, ParseError } from './Errors.js';

describe('Errors', () => {
    const url = new URL('https://user:token@example.invalid/cspell.json?key=abc#part');

    test.each`
        reason                    | expected
        ${undefined}              | ${'Unable to parse https://example.invalid/cspell.json'}
        ${'Invalid YAML content'} | ${'Invalid YAML content https://example.invalid/cspell.json'}
    `('ParseError $reason', ({ reason, expected }) => {
        const err = new ParseError(url, reason);
        expect(err.message).toBe(expected);
        expect(err.url).toBe(url);
    });

    test('ParseError keeps the url but leaves it out of a display of the error', () => {
        const err = new ParseError(url);
        expect(err.url).toBe(url);
        expect(Object.keys(err)).not.toContain('url');
        expect(inspect(err)).not.toContain('token');
    });

    test('assertParsed accepts a valid value', () => {
        expect(() => assertParsed({}, isObject, url)).not.toThrow();
    });

    test('assertParsed rejects an invalid value', () => {
        expect(() => assertParsed([], isObject, url, 'Invalid content')).toThrowError(
            new ParseError(url, 'Invalid content'),
        );
    });
});

function isObject(value: unknown): value is object {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
