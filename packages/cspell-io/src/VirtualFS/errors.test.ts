import { describe, expect, test } from 'vitest';

import { VFSNotFoundError, VFSNotImplemented, VFSNotSupported } from './errors.js';

describe('errors', () => {
    test('VFSNotImplemented', () => {
        const error = new VFSNotImplemented('test');
        expect(error).toBeInstanceOf(VFSNotImplemented);
        expect(error.message).toBe('Method test is not implemented');
    });

    test('messages name the URL without its user name, password, query or fragment', () => {
        const url = new URL('https://user:token@example.com/words.txt?key=abc#part');
        expect(new VFSNotSupported('readFile', url).message).toBe(
            'Method readFile is not supported for https://example.com/words.txt',
        );
        expect(new VFSNotFoundError(url).message).toBe('Not found: https://example.com/words.txt');
    });
});
