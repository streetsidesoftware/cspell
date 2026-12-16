import { join, resolve, win32 } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Issue } from '@cspell/cspell-types';
import { describe, expect, test } from 'vitest';

import { getArtifactLocation, getRegion } from './location.js';

describe('Validate node:path assumptions', () => {
    test('recognizes a UNC root only with a host and share', () => {
        expect(win32.parse('//server/share/project').root).toBe('//server/share/');
        expect(win32.parse('//server').root).toBe('/');
        expect(win32.parse('///server/share/project').root).toBe('/');
    });
});

describe('Validate node:url assumptions', () => {
    test('converts a Windows path on any host and decodes the URL once', () => {
        const path = 'C:\\docs\\100% #1.md';
        const url = pathToFileURL(path, { windows: true });
        expect(url.href).toBe('file:///C:/docs/100%25%20%231.md');
        expect(fileURLToPath(url, { windows: true })).toBe(path);
    });
});

describe('artifact locations', () => {
    const root = resolve('project');
    const file = join('docs', 'café #100%.md');
    const encoded = 'docs/caf%C3%A9%20%23100%25.md';

    test.each([file, join(root, file), pathToFileURL(join(root, file)).href])('encodes %s once', (uri) => {
        expect(getArtifactLocation(uri, root)).toEqual({ uri: encoded, uriBaseId: '%SRCROOT%' });
    });

    test.each([
        ['C:\\project', 'c:\\project\\docs\\two words.md', 'docs/two%20words.md'],
        ['C:/project', 'file:///C:/project/docs/100%25.md', 'docs/100%25.md'],
        ['C:/project', 'docs\\file.md', 'docs/file.md'],
        ['\\\\server\\share\\project', '//server/share/project/f.txt', 'f.txt'],
        ['//server/share/project', 'file://server/share/project/f.txt', 'f.txt'],
        ['/project', '//project/docs/file.md', 'docs/file.md'],
        ['/project', 'file:///project/🌍.md', '%F0%9F%8C%8D.md'],
        ['/project', '\uFFFD.md', '%EF%BF%BD.md'],
        ['/project', 'file:///project/%2520.md', '%2520.md'],
        ['/project', '../project/..hidden.md', '..hidden.md'],
    ])('uses paths relative to %s for %s', (root, uri, expected) => {
        expect(getArtifactLocation(uri, root)).toEqual({ uri: expected, uriBaseId: '%SRCROOT%' });
    });

    test.each([
        ['/project', '../other #1.md', 'file:///other%20%231.md'],
        ['/project', 'file:///project-two/100%25.md', 'file:///project-two/100%25.md'],
        ['C:\\project', 'D:\\docs\\index.md', 'file:///D:/docs/index.md'],
        ['/project', 'C:\\docs\\index.md', 'file:///C:/docs/index.md'],
        ['C:\\project', '\\\\server\\share\\docs\\index.md', 'file://server/share/docs/index.md'],
        ['C:\\project', '//server/share/docs/index.md', 'file://server/share/docs/index.md'],
        ['\\\\server\\share\\project', '//second/docs/paper.txt', 'file://second/docs/paper.txt'],
        ['/project', '//second/docs/paper.txt', 'file:///second/docs/paper.txt'],
    ])('omits the base ID outside %s for %s', (root, uri, expected) => {
        expect(getArtifactLocation(uri, root)).toEqual({ uri: expected });
    });

    test('omits the location when the root contains an unpaired surrogate', () => {
        expect(getArtifactLocation('file.md', '/project/\uD800')).toBeUndefined();
    });

    test.each([
        undefined,
        '',
        '-',
        'stdin',
        'stdin://',
        'stdin:///project/',
        'untitled:1',
        'file://',
        'file:///bad%2F.md',
        '\uD800.md',
        'bad\0name',
    ])('omits the location for %s', (uri) => {
        expect(getArtifactLocation(uri, root)).toBeUndefined();
    });
});

describe('regions', () => {
    const issue: Issue = { text: 'word', line: { text: 'word', offset: 4 }, offset: 4, row: 2, col: 1 };

    test.each([
        ['word', 'word', 1, undefined, 5],
        ['🌍abc', '🌍', 1, undefined, 3],
        ['🌍word', 'word', 3, undefined, 7],
        ['cafe\u0301', 'cafe\u0301', 1, undefined, 6],
        ['cafe\u0301', 'café', 1, 5, 6],
    ] as const)('uses UTF-16 columns for %s (%s)', (line, text, col, length, endColumn) => {
        const value = { ...issue, line: { text: line, offset: 4 }, offset: 4 + col - 1, text, col, length };
        expect(getRegion(value)).toEqual({ startLine: 2, startColumn: col, endColumn });
    });

    test.each([
        { text: 'a\nb' },
        { text: 'a\rb' },
        { text: 'a\u2028b' },
        { line: { text: 'a\r\nb', offset: 4 } },
        { length: 5 },
        { length: -1 },
        { length: 1.5 },
        { length: Number.NaN },
    ])('omits an uncertain end column for %j', (change) => {
        expect(getRegion({ ...issue, ...change })).toEqual({ startLine: 2, startColumn: 1 });
    });

    test.each([{ row: 0 }, { col: -1 }, { col: 1.5 }, { row: Number.POSITIVE_INFINITY }])(
        'omits the region for invalid coordinates %j',
        (change) => {
            expect(getRegion({ ...issue, ...change })).toBeUndefined();
        },
    );
});
