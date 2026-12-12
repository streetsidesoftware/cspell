import { inspect } from 'node:util';

import { describe, expect, test } from 'vitest';

import { ErrorWithUrl, ErrorWithUrlCleaned } from './ErrorWithUrl.js';

describe('ErrorWithUrl', () => {
    const url = new URL('https://user:token@example.invalid/cspell.json?key=abc#part');

    test('ErrorWithUrl keeps the url and the message, and leaves the url out of a display of the error', () => {
        const err = new ErrorWithUrl('message', url);
        expect(err.message).toBe('message');
        expect(err.url).toBe(url);
        expect(Object.keys(err)).not.toContain('url');
        expect(inspect(err)).not.toContain('token');
    });

    test('ErrorWithUrlCleaned names the url without its user name, password, query or fragment', () => {
        const cause = new Error('cause');
        const err = new ErrorWithUrlCleaned(`Failed: "${url.href}"`, url, { cause });
        expect(err).toBeInstanceOf(ErrorWithUrl);
        expect(err.message).toBe('Failed: "https://example.invalid/cspell.json"');
        expect(err.url).toBe(url);
        expect(err.cause).toBe(cause);
        expect(inspect(err)).not.toContain('token');
    });
});
