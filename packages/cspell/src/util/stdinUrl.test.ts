import Path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';

import { isStdinUrl, isStdinWithoutFileName, resolveStdinUrl } from './stdinUrl.js';

const filenameURL = new URL(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = Path.dirname(__filename);
const dirUrl = new URL('./', import.meta.url);
const stdinUrl = dirUrl.href.replace(/^file:/, 'stdin:');

describe('stdinUrl', () => {
    test.each`
        url                         | expected
        ${'stdin://'}               | ${true}
        ${'stdin:///'}              | ${true}
        ${'stdin:///project/'}      | ${true}
        ${'stdin:///project/a.txt'} | ${false}
        ${'stdin:a.txt'}            | ${false}
        ${'file:///project/'}       | ${false}
    `('isStdinWithoutFileName is true only when the path is empty or ends in /: $url', ({ url, expected }) => {
        expect(isStdinWithoutFileName(new URL(url))).toBe(expected);
    });

    test('isStdinUrl', () => {
        expect(isStdinUrl('stdin://')).toBe(true);
        expect(isStdinUrl('stdin:')).toBe(true);
        expect(isStdinUrl('stdin://foo')).toBe(true);
    });

    test.each`
        url                               | expected
        ${'stdin://'}                     | ${stdinUrl}
        ${'stdin:'}                       | ${stdinUrl}
        ${'stdin:package.json'}           | ${new URL('package.json', stdinUrl).href}
        ${'stdin:./issue 7517/README.md'} | ${new URL('issue 7517/README.md', stdinUrl).href}
        ${'stdin:./package.json'}         | ${new URL('package.json', stdinUrl).href}
        ${'stdin:' + __filename}          | ${new URL(filenameURL.pathname, stdinUrl).href}
        ${'stdin://' + __filename}        | ${new URL(filenameURL.pathname, stdinUrl).href}
    `('resolveStdinUrl $url', ({ url, expected }) => {
        expect(resolveStdinUrl(url, __dirname).href).toBe(expected);
        expect(resolveStdinUrl(url, dirUrl).href).toBe(expected);
        // check nested resolve
        expect(resolveStdinUrl(resolveStdinUrl(url, __dirname).href, dirUrl.href).href).toBe(expected);
    });
});
