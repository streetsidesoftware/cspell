import { describe, expect, test } from 'vitest';

import { CFileReference, createFileReference, renameFileReference } from './CFileReference.js';

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe('CFileReference', () => {
    test('JSON.stringify', () => {
        const ref = new CFileReference(new URL('https://example.com/file.txt'), 'base64', 'original.txt', 'utf8, gzip');
        expect(JSON.parse(JSON.stringify(ref))).toEqual({
            url: 'https://example.com/file.txt',
            encoding: 'base64',
            encodingChain: 'utf8, gzip',
            baseFilename: 'original.txt',
        });
    });

    test.each`
        newUrl                                      | baseFilename      | expected
        ${'https://example.com/new.txt'}            | ${'original.txt'} | ${'new.txt'}
        ${'https://example.com/new.txt'}            | ${undefined}      | ${'new.txt'}
        ${'https://example.com/'}                   | ${'original.txt'} | ${'original.txt'}
        ${'data:text/plain,hello'}                  | ${'original.txt'} | ${'original.txt'}
        ${'data:text/plain,hello'}                  | ${undefined}      | ${undefined}
        ${'data:text/plain;filename=new.txt,hello'} | ${'original.txt'} | ${'new.txt'}
    `('renameFileReference $baseFilename to $newUrl', ({ newUrl, baseFilename, expected }) => {
        const url = new URL(newUrl);
        const original = { url: new URL('https://example.com/file.txt'), encoding: 'utf16le', baseFilename } as const;
        const ref = renameFileReference(original, url);
        expect(ref.url).toBe(url);
        expect(ref.encoding).toBe('utf16le');
        expect(ref.baseFilename).toBe(expected);
    });

    test('from keeps the encodings', () => {
        const url = new URL('https://example.com/file.txt');
        const ref = CFileReference.from({ url, encodingChain: 'utf8, gzip', encoding: 'base64' });
        expect(ref).toEqual(oc({ encodingChain: 'utf8, gzip', encoding: 'base64' }));
    });

    test.each`
        change
        ${{}}
        ${{ url: new URL('https://example.com/new.txt'), baseFilename: 'new.txt' }}
        ${{ encoding: undefined, encodingChain: 'utf8' }}
    `('with $change', ({ change }) => {
        const url = new URL('https://example.com/file.txt');
        const ref = new CFileReference(url, 'base64', 'original.txt', 'utf8, gzip');
        const original = { ...ref };
        const changed = ref.with(change);
        expect(changed).toBeInstanceOf(CFileReference);
        expect(changed).not.toBe(ref);
        expect({ ...changed }).toEqual({ ...original, ...change });
        expect({ ...ref }).toEqual(original);
    });

    test.each`
        given           | chain           | encoding     | expectedChain
        ${undefined}    | ${undefined}    | ${undefined} | ${undefined}
        ${undefined}    | ${'utf8, gzip'} | ${'base64'}  | ${'utf8, gzip'}
        ${'utf8, gzip'} | ${undefined}    | ${undefined} | ${'utf8, gzip'}
        ${'utf8, gzip'} | ${undefined}    | ${'base64'}  | ${'utf8, gzip'}
        ${'utf8'}       | ${'gzip'}       | ${'base64'}  | ${'utf8, gzip'}
    `('createFileReference adds $given to $chain + $encoding', ({ given, chain, encoding, expectedChain }) => {
        const original = { url: new URL('https://example.com/file.txt'), baseFilename: 'a.txt', encoding };
        const ref = createFileReference({ ...original, encodingChain: chain }, given);
        expect(ref).toEqual({ ...original, encodingChain: expectedChain });
    });

    test('createFileReference from a URL', () => {
        const url = new URL('https://example.com/file.txt');
        expect(createFileReference(url)).toEqual({ url });
        expect(createFileReference(url, 'utf8, gzip')).toEqual({ url, encodingChain: 'utf8, gzip' });
    });

    test('renameFileReference keeps the encodings', () => {
        const url = new URL('https://example.com/file.txt');
        const ref = renameFileReference({ url, encodingChain: 'utf8, gzip', encoding: 'base64' }, url);
        expect(ref).toEqual(oc({ encodingChain: 'utf8, gzip', encoding: 'base64' }));
    });

    test('renameFileReference with a new base filename', () => {
        const ref = { url: new URL('https://example.com/file.txt'), baseFilename: 'original.txt' };
        const renamed = renameFileReference(ref, new URL('https://example.com/new.txt'), 'renamed.txt');
        expect(renamed.baseFilename).toBe('renamed.txt');
    });
});
