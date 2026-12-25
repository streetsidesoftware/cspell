import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

import { describe, expect, test } from 'vitest';

import type { FileResource } from '../models/FileResource.js';
import { CFileResource, decodeFileResource, fromFileResource, renameFileResource } from './CFileResource.js';
import { isGZipped } from './encode-decode.js';

const gzip = promisify(zlib.gzip);

class FileWithGetters implements FileResource {
    constructor(readonly url: URL) {}

    get content(): string {
        return 'hello';
    }

    get baseFilename(): string {
        return 'original.txt';
    }
}

describe('CFileResource', () => {
    describe('from', () => {
        test('should create a CFileResource from a FileResource', () => {
            // Arrange
            const fileResource = {
                url: new URL('https://example.com/file.txt'),
                content: 'Hello, world!',
                encoding: 'utf8',
            } as const;

            // Act
            const cFileResource = CFileResource.from(fileResource);

            // Assert
            expect(cFileResource.url).toEqual(fileResource.url);
            expect(cFileResource.content).toEqual(fileResource.content);
            expect(cFileResource.encoding).toEqual(fileResource.encoding);
            expect(cFileResource.baseFilename).toBe('file.txt');
        });

        test('should create a CFileResource from a FileResource and content', () => {
            // Arrange
            const fileResource = {
                url: new URL('https://example.com/file.txt'),
                content: 'Hello, world!',
                encoding: 'utf8',
            } as const;

            const content = 'Welcome to a new day!';

            // Act
            const cFileResource1 = CFileResource.from(fileResource);
            const cFileResource2 = CFileResource.from(cFileResource1, content);
            const cFileResource3 = CFileResource.from(cFileResource1);

            // Assert
            expect(cFileResource1).not.toBe(cFileResource2);
            expect(cFileResource1).toBe(cFileResource3);
            expect(cFileResource2.url).toEqual(fileResource.url);
            expect(cFileResource2.content).toEqual(content);
            expect(cFileResource2.encoding).toEqual(fileResource.encoding);
            expect(cFileResource2.baseFilename).toBe('file.txt');
        });

        test('should create a CFileResource from a FileReference and content', () => {
            // Arrange
            const fileReference = {
                url: new URL('https://example.com/file.txt'),
            };
            const content = 'Hello, world!';

            // Act
            const cFileResource = CFileResource.from(fileReference, content);

            // Assert
            expect(cFileResource.url).toBe(fileReference.url);
            expect(cFileResource.content).toEqual(content);
            expect(cFileResource.encoding).toBeUndefined();
            expect(cFileResource.baseFilename).toBe('file.txt');
        });

        test('should create a CFileResource from a URL, content, and optional parameters', () => {
            // Arrange
            const url = new URL('https://example.com/file.txt');
            const content = 'Hello, world!';
            const encoding = 'utf8';
            const baseFilename = 'file.txt';

            // Act
            const cFileResource = CFileResource.from(url, content, encoding, baseFilename);

            // Assert
            expect(cFileResource.url).toEqual(url);
            expect(cFileResource.content).toEqual(content);
            expect(cFileResource.encoding).toEqual(encoding);
            expect(cFileResource.baseFilename).toBe('file.txt');
        });

        test.each`
            content                 | encoding
            ${'aGVsbG8='}           | ${'base64'}
            ${'68656c6c6f'}         | ${'hex'}
            ${Buffer.from('hello')} | ${'base64'}
        `('keeps the content and encoding as given: $content $encoding', async ({ content, encoding }) => {
            const file = CFileResource.from({ url: new URL('https://example.com/file.txt'), content, encoding });
            expect(file.content).toBe(content);
            expect(file.encoding).toBe(encoding);
            expect(await file.getBytes()).toEqual(Buffer.from('hello'));
        });

        test.each`
            content                    | encoding
            ${'aGVsbG8='}              | ${'base64'}
            ${Buffer.from('aGVsbG8=')} | ${'base64'}
            ${Buffer.from('aGVsbG8')}  | ${'base64url'}
            ${Buffer.from('68656c')}   | ${'hex'}
        `('getText returns $encoding content as given: $content', ({ content, encoding }) => {
            const file = CFileResource.from({ url: new URL('https://example.com/file.txt'), content, encoding });
            expect(file.getText()).toBe(content.toString());
        });

        test('binary data', async () => {
            const text = 'Hello, world!';
            const encoder = new TextEncoder();
            const content = encoder.encode(text);
            const decoder = new TextDecoder();

            const cFileResource = CFileResource.from(new URL('https://example.com/file.txt'), content);

            const fileData = await cFileResource.getBytes();
            expect([...fileData]).toEqual([...content]);
            expect(decoder.decode(fileData)).toBe(text);
        });

        test('binary data compressed', async () => {
            const text = 'Hello, world!';
            const data = Buffer.from(text, 'utf8');
            const content = await gzip(data);
            const decoder = new TextDecoder();

            const cFileResource = CFileResource.from(new URL('https://example.com/file.txt.gz'), content);
            expect(await cFileResource.getBytes()).toBe(content);
            expect(() => cFileResource.getText()).toThrowError('Compressed content must be decompressed');

            const fileData = await (await decodeFileResource(cFileResource)).getBytes();
            expect([...fileData]).toEqual([...data]);
            expect(decoder.decode(fileData)).toBe(text);
        });
    });

    describe('fromFileResource', () => {
        test('should create a CFileResource from a FileResource', () => {
            // Arrange

            const content = 'Hello, world!';

            const fileResource = {
                url: new URL('https://example.com/file.txt'),
                content: Buffer.from(content),
                encoding: 'utf8',
            } as const;

            // Act
            const cFileResource = fromFileResource(fileResource);

            // Assert
            expect(cFileResource.url).toEqual(fileResource.url);
            expect(cFileResource.content).toEqual(fileResource.content);
            expect(cFileResource.getText()).toEqual(content);
            expect(cFileResource.encoding).toEqual(fileResource.encoding);
            expect(cFileResource.baseFilename).toBe('file.txt');
        });

        test.each`
            encoding     | expected
            ${undefined} | ${undefined}
            ${'utf8'}    | ${'utf8'}
        `('should accept a file resource with getters, encoding: $encoding', ({ encoding, expected }) => {
            const url = new URL('https://example.com/file.txt');
            const file = fromFileResource(new FileWithGetters(url), encoding);
            expect(file.url).toBe(url);
            expect(file.getText()).toBe('hello');
            expect(file.encoding).toBe(expected);
            expect(file.baseFilename).toBe('original.txt');
        });
    });

    describe('renameFileResource', () => {
        test.each`
            baseFilename     | expected
            ${undefined}     | ${'original.txt'}
            ${'renamed.txt'} | ${'renamed.txt'}
        `('baseFilename: $baseFilename', ({ baseFilename, expected }) => {
            const url = new URL('https://example.com/new.txt');
            const file = renameFileResource(new FileWithGetters(new URL('file.txt', url)), url, baseFilename);
            expect(file.url).toBe(url);
            expect(file.content).toBe('hello');
            expect(file.baseFilename).toBe(expected);
        });

        test('should use the new URL when there is no base filename', () => {
            const url = new URL('https://example.com/new.txt');
            const file = renameFileResource({ url: new URL('file.txt', url), content: 'hello', encoding: 'utf8' }, url);
            expect(file.baseFilename).toBe('new.txt');
            expect(file.encoding).toBe('utf8');
        });
    });

    test.each`
        content                                      | fileEncoding | encoding     | expected   | textEncoding
        ${'hello'}                                   | ${undefined} | ${undefined} | ${'hello'} | ${undefined}
        ${Buffer.from('hello')}                      | ${'utf8'}    | ${undefined} | ${'hello'} | ${'utf8'}
        ${'aGVsbG8='}                                | ${'base64'}  | ${undefined} | ${'hello'} | ${undefined}
        ${'aGVsbG8='}                                | ${'base64'}  | ${'utf8'}    | ${'hello'} | ${'utf8'}
        ${'aGVsbG8='}                                | ${undefined} | ${'base64'}  | ${'hello'} | ${undefined}
        ${Buffer.from('aGVsbG8=')}                   | ${'base64'}  | ${'base64'}  | ${'hello'} | ${undefined}
        ${Buffer.from('aGVsbG8=')}                   | ${'base64'}  | ${undefined} | ${'hello'} | ${undefined}
        ${zlib.gzipSync('hello')}                    | ${undefined} | ${undefined} | ${'hello'} | ${undefined}
        ${zlib.gzipSync('hello').toString('base64')} | ${'base64'}  | ${undefined} | ${'hello'} | ${undefined}
    `(
        'decodeFileResource $content, file: $fileEncoding, requested: $encoding',
        async ({ content, fileEncoding, encoding, expected, textEncoding }) => {
            const url = new URL('https://example.com/file.txt');
            const file = await decodeFileResource({ url, content, encoding: fileEncoding }, encoding);
            expect(file.getText()).toBe(expected);
            expect(file.encoding).toBe(textEncoding);
        },
    );

    test.each`
        times | expected
        ${1}  | ${false}
        ${2}  | ${false}
        ${3}  | ${true}
    `('decodeFileResource content compressed $times times', async ({ times, expected }) => {
        let content = Buffer.from('hello');
        for (let i = 0; i < times; ++i) content = zlib.gzipSync(content);
        const file = await decodeFileResource({ url: new URL('https://example.com/file.txt'), content });
        expect(isGZipped(file.content)).toBe(expected);
    });
});
