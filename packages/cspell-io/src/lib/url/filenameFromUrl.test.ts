import { describe, expect, test } from 'vitest';

import { toDataUrl } from '../../common/dataUrl.js';
import { filenameFromUrl } from './filenameFromUrl.js';

describe('filenameFromUrl', () => {
    test.each`
        url                                                        | expected
        ${'https://example.com/path/file.txt?q=1#hash'}            | ${'file.txt'}
        ${'https://example.com/path/'}                             | ${undefined}
        ${'data:text/plain,hello'}                                 | ${undefined}
        ${'data:text/plain;filename=,hello'}                       | ${undefined}
        ${'data:text/plain,;filename=content.txt'}                 | ${undefined}
        ${'data:text/plain;filename=50%.txt,hello'}                | ${undefined}
        ${'data:text/plain;filename=%E9.txt,hello'}                | ${undefined}
        ${'data:text/plain;filename=hello.txt,Hello'}              | ${'hello.txt'}
        ${'data:text/plain;filename=hello.txt;charset=utf8,Hello'} | ${'hello.txt'}
        ${'data:text/plain;filename=hello.txt;base64,SGVsbG8='}    | ${'hello.txt'}
    `('$url', ({ url, expected }) => {
        expect(filenameFromUrl(new URL(url))).toBe(expected);
    });

    test('a filename written by toDataUrl', () => {
        const filename = 'my file, v1;é.txt';
        expect(filenameFromUrl(toDataUrl('hello', 'text/plain', [['filename', filename]]))).toBe(filename);
    });
});
