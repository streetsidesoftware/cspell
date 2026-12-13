import path, { posix, win32 } from 'node:path';
import { pathToFileURL } from 'node:url';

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

    const cwd = '/work/project';
    const remote = new URL('https://example.com/dicts/words.txt');

    test.each`
        location                                      | format     | expected
        ${new URL('file:///work/project/dict/a.txt')} | ${'long'}  | ${'dict/a.txt'}
        ${new URL('file:///work/project/dict/a.txt')} | ${'short'} | ${'a.txt'}
        ${new URL('file:///work/project/dict/a.txt')} | ${'full'}  | ${'/work/project/dict/a.txt'}
        ${new URL('file:///work/other/a.txt')}        | ${'short'} | ${'../a.txt'}
        ${new URL('file:///work/project/a%20b.txt')}  | ${'long'}  | ${'a b.txt'}
        ${new URL('file://server/share/a.txt')}       | ${'long'}  | ${'file://server/share/a.txt'}
        ${remote}                                     | ${'long'}  | ${'https://example.com/dicts/words.txt'}
        ${remote}                                     | ${'short'} | ${'words.txt'}
        ${remote}                                     | ${'full'}  | ${'https://example.com/dicts/words.txt'}
        ${remote}                                     | ${'hide'}  | ${''}
        ${'${env:CSPELL_URL}/../words.txt'}           | ${'long'}  | ${'${env:CSPELL_URL}/../words.txt'}
        ${'${env:CSPELL_URL}/../words.txt'}           | ${'short'} | ${'${env:CSPELL_URL}/../words.txt'}
        ${'${env:CSPELL_URL}/../words.txt'}           | ${'hide'}  | ${''}
    `('formatDictionaryLocation $location $format', ({ location, format, expected }) => {
        const options = { cwd, dictionaryPathFormat: format, iPath: posix } as const;
        expect(formatDictionaryLocation(location, 80, options)).toBe(expected);
    });

    test('formatDictionaryLocation shows text as it is, trimmed to the width', () => {
        const options = { cwd, dictionaryPathFormat: 'long', iPath: posix } as const;
        expect(formatDictionaryLocation('memory', 80, options)).toBe('memory');
        expect(formatDictionaryLocation('0123/56789', 7, options)).toBe('…/56789');
    });

    test('formatDictionaryLocation writes a local file with the rules of the path interface', () => {
        const options = { cwd: 'D:/work/project', dictionaryPathFormat: 'long', iPath: win32 } as const;
        const location = new URL('file:///D:/work/project/dict/a.txt');
        expect(formatDictionaryLocation(location, 80, options)).toBe('dict\\a.txt');
    });

    test('formatDictionaryLocation makes a local file relative to the current working directory', () => {
        const options = { cwd: process.cwd(), dictionaryPathFormat: 'long', iPath: path } as const;
        const location = pathToFileURL(path.resolve('dict/words.txt'));
        expect(formatDictionaryLocation(location, 80, options)).toBe(path.join('dict', 'words.txt'));
    });
});
