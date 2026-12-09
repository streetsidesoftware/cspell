import path, { posix } from 'node:path';

import { describe, expect, test } from 'vitest';

import { formatDictionaryLocation, trimMidPath } from './helpers.js';

describe('helpers', () => {
    test.each`
        path                      | width | expected
        ${''}                     | ${20} | ${''}
        ${'0123456789'}           | ${7}  | ${'012…789'}
        ${'0123/56789'}           | ${7}  | ${'…/56789'}
        ${'0123/56789'}           | ${9}  | ${'…/56789'}
        ${'0123/56789/1234/6789'} | ${20} | ${'0123/56789/1234/6789'}
        ${'0123/89/77/1234/6789'} | ${19} | ${'0123/89/…/1234/6789'}
        ${'0123/8/7/1gh1234/689'} | ${19} | ${'0123/…/1gh1234/689'}
    `('trimMidPath $path $width', ({ path, width, expected }) => {
        expect(trimMidPath(path, width, '/')).toBe(expected);
    });

    test.each`
        location                                 | expected
        ${'/work/project/dict/words.txt'}        | ${'dict/words.txt'}
        ${'https://example.com/dicts/words.txt'} | ${'https://example.com/dicts/words.txt'}
        ${'${env:CSPELL_URL}/../words.txt'}      | ${'${env:CSPELL_URL}/../words.txt'}
    `('formatDictionaryLocation makes only an absolute path relative to cwd $location', ({ location, expected }) => {
        const options = { cwd: '/work/project', dictionaryPathFormat: 'long', iPath: posix } as const;
        expect(formatDictionaryLocation(location, 80, options)).toBe(expected);
    });

    test('formatDictionaryLocation does not make a URL relative to the current working directory', () => {
        const options = { cwd: process.cwd(), dictionaryPathFormat: 'long', iPath: path } as const;
        const location = 'https://example.com/dicts/words.txt';
        expect(formatDictionaryLocation(location, 80, options)).toBe(location);
    });

    test.each`
        format     | expected
        ${'long'}  | ${'https://example.com/dicts/words.txt'}
        ${'short'} | ${'words.txt'}
        ${'full'}  | ${'https://example.com/dicts/words.txt'}
        ${'hide'}  | ${''}
    `('formatDictionaryLocation formats a URL $format', ({ format, expected }) => {
        const options = { cwd: '/work/project', dictionaryPathFormat: format, iPath: posix } as const;
        expect(formatDictionaryLocation('https://example.com/dicts/words.txt', 80, options)).toBe(expected);
    });
});
