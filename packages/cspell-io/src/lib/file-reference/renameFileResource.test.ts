import { describe, expect, test } from 'vitest';

import type { FileResource } from '../../models/FileResource.js';
import { renameFileResource } from './renameFileResource.js';

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

class FileWithGetters implements FileResource {
    constructor(readonly url: URL) {}

    get content(): string {
        return 'hello';
    }

    get baseFilename(): string {
        return 'original.txt';
    }
}

describe('renameFileResource', () => {
    test.each`
        newUrl                                      | baseFilename     | expected
        ${'https://example.com/new.txt'}            | ${undefined}     | ${'new.txt'}
        ${'https://example.com/new.txt'}            | ${'renamed.txt'} | ${'renamed.txt'}
        ${'https://example.com/'}                   | ${undefined}     | ${'original.txt'}
        ${'data:text/plain,hello'}                  | ${undefined}     | ${'original.txt'}
        ${'data:text/plain,hello'}                  | ${'renamed.txt'} | ${'renamed.txt'}
        ${'data:text/plain;filename=new.txt,hello'} | ${undefined}     | ${'new.txt'}
    `('to $newUrl, baseFilename: $baseFilename', ({ newUrl, baseFilename, expected }) => {
        const url = new URL(newUrl);
        const original = new FileWithGetters(new URL('https://example.com/file.txt'));
        const file = renameFileResource(original, url, baseFilename);
        expect(file.url).toBe(url);
        expect(file.content).toBe('hello');
        expect(file.baseFilename).toBe(expected);
    });

    test('should return a plain copy', () => {
        const url = new URL('https://example.com/new.txt');
        const file = renameFileResource(new FileWithGetters(new URL('https://example.com/file.txt')), url);
        expect(Object.getPrototypeOf(file)).toBe(Object.prototype);
        expect(file).toEqual({ url, content: 'hello', baseFilename: 'new.txt' });
    });

    test('should keep the encodings', () => {
        const url = new URL('https://example.com/new.txt');
        const original = { url, content: 'aGk=', encodingChain: 'utf8, gzip', encoding: 'base64' } as const;
        const file = renameFileResource(original, url);
        expect(file).toEqual(oc({ encodingChain: 'utf8, gzip', encoding: 'base64' }));
    });
});
