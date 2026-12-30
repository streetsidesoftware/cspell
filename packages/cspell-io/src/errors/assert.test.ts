import { describe, expect, test } from 'vitest';

import { assert, assertWithError } from './assert.js';
import { AssertionError } from './errors.js';

describe('assert', () => {
    test.each`
        value
        ${true}
        ${'hello'}
        ${{}}
    `('assert $value', ({ value }) => {
        expect(() => assert(value)).not.toThrow();
    });

    test.each`
        value         | message      | expected
        ${false}      | ${'test'}    | ${new AssertionError('test')}
        ${0}          | ${undefined} | ${new AssertionError('Assertion failed')}
        ${undefined}  | ${null}      | ${new AssertionError('Assertion failed')}
        ${null}       | ${''}        | ${new AssertionError('')}
        ${Number.NaN} | ${'NaN'}     | ${new AssertionError('NaN')}
    `('failed assert $value', ({ value, message, expected }) => {
        expect(() => assert(value, message)).toThrow(expected);
    });
});

describe('assertWithError', () => {
    class NotFoundError extends Error {
        constructor(name: string, id: number) {
            super(`Not found: ${name} ${id}`);
        }
    }

    test('does not throw when the value is truthy', () => {
        expect(() => assertWithError('hello', NotFoundError, 'item', 42)).not.toThrow();
    });

    test('throws the error, created with the arguments', () => {
        const fn = () => assertWithError(undefined, NotFoundError, 'item', 42);
        expect(fn).toThrow(NotFoundError);
        expect(fn).toThrow('Not found: item 42');
    });
});
