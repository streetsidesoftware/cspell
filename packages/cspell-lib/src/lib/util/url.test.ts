import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { srcDirectory } from '../pkg-info.mjs';
import {
    cwdURL,
    getSourceDirectoryUrl,
    isDataURL,
    isFileURL,
    isURLLike,
    relativeTo,
    relativeToCwd,
    resolveFileWithURL,
    toDisplayFileLocation,
    toFileDirURL,
    toFilePathOrHref,
    toFileUrl,
    toMessageFileName,
    windowsDriveLetterToUpper,
} from './url.js';

describe('url', () => {
    describe('toFilePathOrHref', () => {
        test.each`
            url                            | expected
            ${u('/path/to/file.txt')}      | ${f(u('/path/to/file.txt'))}
            ${u('/path/to/file.txt').href} | ${f(u('/path/to/file.txt'))}
        `('should convert a file URL to a path $url', ({ url, expected }) => {
            const result = toFilePathOrHref(url);
            expect(result).toBe(expected);
        });

        test('should return the href for non-file URLs', () => {
            const url = new URL('https://example.com');
            const result = toFilePathOrHref(url);
            expect(result).toBe('https://example.com/');
        });
    });

    describe('getSourceDirectoryUrl', () => {
        test('should return the URL for the source directory', () => {
            const result = getSourceDirectoryUrl();
            expect(result.href).toBe(pathToFileURL(srcDirectory + '/').href);
        });
    });

    describe('relativeTo', () => {
        test('should resolve a path relative to a URL', () => {
            const path = 'file.txt';
            const relativeToUrl = u('/path/to/');
            const result = relativeTo(path, relativeToUrl);
            expect(result.href).toBe(u('/path/to/file.txt').href);
        });

        test('should resolve a path relative to the current working directory if no URL is provided', () => {
            const filePath = 'file.txt';
            const result = relativeTo(filePath);
            expect(result.href).toBe(pathToFileURL(path.join(process.cwd(), 'file.txt')).href);
        });

        test.each`
            filename          | relativeToUrl               | expected
            ${process.cwd()}  | ${undefined}                | ${pathToFileURL(process.cwd())}
            ${'src/file.txt'} | ${undefined}                | ${pathToFileURL(path.join(process.cwd(), 'src/file.txt'))}
            ${'src/file.txt'} | ${new URL(import.meta.url)} | ${new URL('src/file.txt', import.meta.url)}
            ${process.cwd()}  | ${new URL(import.meta.url)} | ${pathToFileURL(process.cwd())}
        `('relativeTo $filename $relativeToUrl', ({ filename, relativeToUrl, expected }) => {
            const result = relativeTo(filename, relativeToUrl);
            expect(result.href).toBe(expected?.href);
        });
    });

    describe('relativeToCwd', () => {
        const remoteNearCwd = new URL(`https://example.com${cwdURL().pathname}cspell.json`);
        const badEscape = new URL('a%zz/cspell.json', cwdURL());

        test.each`
            filename                                         | expected
            ${cwdURL()}                                      | ${'./'}
            ${'../../cspell.json'}                           | ${'../../cspell.json'}
            ${'../../../cspell.json'}                        | ${'../../../cspell.json'}
            ${pathToFileURL('../../../../cspell.json')}      | ${path.resolve('../../../../cspell.json')}
            ${pathToFileURL('./samples/cspell.json')}        | ${'./samples/cspell.json'}
            ${pathToFileURL('../samples/cspell.json')}       | ${'../samples/cspell.json'}
            ${new URL('https://example.com/cspell.json')}    | ${'https://example.com/cspell.json'}
            ${new URL('https://u:t@example.com/c.json?k#f')} | ${'https://example.com/c.json'}
            ${remoteNearCwd}                                 | ${remoteNearCwd.href}
            ${new URL('file://server/share/cspell.json')}    | ${'file://server/share/cspell.json'}
            ${pathToFileURL('./my samples/cspell.json')}     | ${'./my samples/cspell.json'}
            ${pathToFileURL('../my samples/cspell.json')}    | ${'../my samples/cspell.json'}
            ${badEscape}                                     | ${badEscape.href}
        `('relativeToCwd $filename', ({ filename, expected }) => {
            expect(relativeToCwd(filename)).toEqual(expected);
        });
    });

    describe('toMessageFileName', () => {
        const localFile = path.resolve('samples/cspell.json');

        test.each`
            file                                                                  | expected
            ${localFile}                                                          | ${localFile}
            ${'samples/cspell.json'}                                              | ${'samples/cspell.json'}
            ${pathToFileURL(localFile)}                                           | ${localFile}
            ${pathToFileURL(localFile).href}                                      | ${localFile}
            ${'https://example.com/cspell.json'}                                  | ${'https://example.com/cspell.json'}
            ${'https://user:token@example.com/cspell.json?key=abc#part'}          | ${'https://example.com/cspell.json'}
            ${new URL('https://user:token@example.com/cspell.json?key=abc#part')} | ${'https://example.com/cspell.json'}
        `('toMessageFileName $file', ({ file, expected }) => {
            expect(toMessageFileName(file)).toEqual(expected);
        });
    });

    describe('toDisplayFileLocation', () => {
        const localFile = path.resolve('samples/words.txt');
        const localUrl = pathToFileURL(localFile).href;

        test.each`
            path                                                           | expected
            ${localFile}                                                   | ${new URL(localUrl)}
            ${localUrl}                                                    | ${new URL(localUrl)}
            ${localUrl + '?query#fragment'}                                | ${new URL(localUrl)}
            ${'https://example.com/dict/words.txt'}                        | ${new URL('https://example.com/dict/words.txt')}
            ${'https://user:pass@example.com/dict/words.txt?key=abc#part'} | ${new URL('https://example.com/dict/words.txt')}
            ${'file://server/share/words.txt?query'}                       | ${new URL('file://server/share/words.txt')}
            ${'${env:CSPELL_URL}/words.txt'}                               | ${'${env:CSPELL_URL}/words.txt'}
            ${'https://example.com/words.txt?key=${env:CSPELL_KEY}'}       | ${'https://example.com/words.txt?key=${env:CSPELL_KEY}'}
            ${'https://[invalid/words.txt?key=abc'}                        | ${'https://[invalid/words.txt?key=abc'}
        `('toDisplayFileLocation $path', ({ path, expected }) => {
            expect(toDisplayFileLocation(path)).toEqual(expected);
        });
    });

    describe('cwdURL', () => {
        test('should return the URL for the current working directory', () => {
            const result = cwdURL();
            expect(result.href).toBe(pathToFileURL('./').href);
        });
    });

    describe('resolveFileWithURL', () => {
        test.each`
            file                                | relativeToUrl                                    | expected
            ${u('/path/to/test/file.txt')}      | ${u('/path/to/')}                                | ${u('/path/to/test/file.txt').href}
            ${u('/path/to/test/file.txt').href} | ${u('/path/to/')}                                | ${u('/path/to/test/file.txt').href}
            ${'file.txt'}                       | ${u('/path/to/README.md')}                       | ${u('/path/to/file.txt').href}
            ${'.'}                              | ${u('/path/to/README.md')}                       | ${u('/path/to/').href}
            ${'..'}                             | ${u('/path/to/README.md')}                       | ${u('/path/').href}
            ${'../code/'}                       | ${u('/path/to/README.md')}                       | ${u('/path/code/').href}
            ${'../file.txt'}                    | ${u('/path/to/')}                                | ${u('/path/file.txt').href}
            ${'../file.txt'}                    | ${u('https://example.com/example/code/project')} | ${'https://example.com/example/file.txt'}
            ${'../file.txt'}                    | ${u('https://example.com/example/code/')}        | ${'https://example.com/example/file.txt'}
            ${'https://example.com/data'}       | ${u('/path/to/')}                                | ${'https://example.com/data'}
        `('should resolve a file URL relative to a URL $file $relativeToUrl', ({ file, relativeToUrl, expected }) => {
            const result = resolveFileWithURL(file, relativeToUrl);
            expect(result.href).toBe(expected);
        });

        test('should resolve a file path relative to a URL', () => {
            const file = 'file.txt';
            const relativeToUrl = u('/path/to/');
            const result = resolveFileWithURL(file, relativeToUrl);
            expect(result.href).toBe(u('/path/to/file.txt').href);
        });
    });

    describe('toFileUrl', () => {
        test('should convert a file path to a file URL', () => {
            const file = '/path/to/file.txt';
            const result = toFileUrl(file);
            expect(result.href).toBe(u('/path/to/file.txt').href);
        });

        test('should return the input if it is already a file URL', () => {
            const file = u('/path/to/file.txt');
            const result = toFileUrl(file);
            expect(result.href).toBe(u('/path/to/file.txt').href);
        });
    });

    test.each`
        url                               | expected
        ${''}                             | ${false}
        ${'data:'}                        | ${true}
        ${'file:///User/home'}            | ${true}
        ${import.meta.url}                | ${true}
        ${new URL('.', import.meta.url)}  | ${true}
        ${'https://example.com/file.txt'} | ${true}
    `('isURLLike $url', ({ url, expected }) => {
        expect(isURLLike(url)).toBe(expected);
    });

    test.each`
        url                               | expected
        ${''}                             | ${false}
        ${'data:'}                        | ${false}
        ${'file:///User/home'}            | ${true}
        ${import.meta.url}                | ${true}
        ${new URL('.', import.meta.url)}  | ${true}
        ${'https://example.com/file.txt'} | ${false}
    `('isFileURL $url', ({ url, expected }) => {
        expect(isFileURL(url)).toBe(expected);
    });

    test.each`
        url                               | expected
        ${''}                             | ${false}
        ${'data:'}                        | ${true}
        ${'file:///User/home'}            | ${false}
        ${'https://example.com/file.txt'} | ${false}
    `('isFileURL $url', ({ url, expected }) => {
        expect(isDataURL(url)).toBe(expected);
    });

    describe('toFileDirUrl', () => {
        test('should convert a directory path to a file URL', () => {
            const dir = u('/path/to/directory');
            const result = toFileDirURL(dir);
            expect(result.href).toBe(u('/path/to/directory/').href);
        });

        test('should return the input if it is already a file URL', () => {
            const dir = u('file:///path/to/directory/');
            const result = toFileDirURL(dir);
            expect(result.href).toBe('file:///path/to/directory/');
        });
    });

    test.each`
        file          | expected
        ${'d:/'}      | ${'d:/'}
        ${'d:\\'}     | ${'D:\\'}
        ${'c:/hello'} | ${'c:/hello'}
        ${'c:hello'}  | ${'c:hello'}
    `('windowsDriveLetterToUpper', ({ file, expected }) => {
        expect(windowsDriveLetterToUpper(file)).toEqual(expected);
    });
});

const rootURL = new URL('/', import.meta.url);

function u(url: string) {
    return new URL(url, rootURL);
}

function f(url: URL) {
    return fileURLToPath(url);
}
