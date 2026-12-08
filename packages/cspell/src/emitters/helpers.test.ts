import { posix } from 'node:path';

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
        dictSource                                 | expected
        ${'/work/project/dict/words.txt'}          | ${'dict/words.txt'}
        ${'./${env:CSPELL_DIR}/../dict/words.txt'} | ${'./${env:CSPELL_DIR}/../dict/words.txt'}
        ${'https://example.com/dicts/words.txt'}   | ${'https://example.com/dicts/words.txt'}
    `(
        'formatDictionaryLocation shows only an absolute path relative to cwd $dictSource',
        ({ dictSource, expected }) => {
            const options = { cwd: '/work/project', dictionaryPathFormat: 'long', iPath: posix } as const;
            expect(formatDictionaryLocation(dictSource, undefined, 80, options)).toBe(expected);
        },
    );

    test.each`
        format     | expected
        ${'long'}  | ${'${env:CSPELL_URL}/words.txt'}
        ${'short'} | ${'${env:CSPELL_URL}/words.txt'}
        ${'full'}  | ${'${env:CSPELL_URL}/words.txt'}
        ${'hide'}  | ${''}
    `('formatDictionaryLocation shows a raw path as is $format', ({ format, expected }) => {
        const options = { cwd: '/work/project', dictionaryPathFormat: format, iPath: posix } as const;
        const dictSource = 'https://secret.example/words.txt';
        expect(formatDictionaryLocation(dictSource, '${env:CSPELL_URL}/words.txt', 80, options)).toBe(expected);
    });
});
