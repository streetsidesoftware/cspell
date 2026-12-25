import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

import { describe, expect, test } from 'vitest';

import { CFileResource, decodeFileResource, fromFileResource, renameFileResource } from './CFileResource.js';
import { isGZipped } from './encode-decode.js';

const gzip = promisify(zlib.gzip);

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
            expect(cFileResource.gz).toBeFalsy();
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
            expect(cFileResource2.gz).toBeFalsy();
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
            expect(cFileResource.gz).toBe(false);
        });

        test('should create a CFileResource from a URL, content, and optional parameters', () => {
            // Arrange
            const url = new URL('https://example.com/file.txt');
            const content = 'Hello, world!';
            const encoding = 'utf8';
            const baseFilename = 'file.txt';
            const gz = true;

            // Act
            const cFileResource = CFileResource.from(url, content, encoding, baseFilename, gz);

            // Assert
            expect(cFileResource.url).toEqual(url);
            expect(cFileResource.content).toEqual(content);
            expect(cFileResource.encoding).toEqual(encoding);
            expect(cFileResource.baseFilename).toBe('file.txt');
            expect(cFileResource.gz).toEqual(gz);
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
            expect(cFileResource.gz).toBeFalsy();
        });
    });

    test.each`
        content                                      | fileEncoding | encoding     | expected   | textEncoding | gz
        ${'hello'}                                   | ${undefined} | ${undefined} | ${'hello'} | ${undefined} | ${false}
        ${Buffer.from('hello')}                      | ${'utf8'}    | ${undefined} | ${'hello'} | ${'utf8'}    | ${false}
        ${'aGVsbG8='}                                | ${'base64'}  | ${undefined} | ${'hello'} | ${undefined} | ${false}
        ${'aGVsbG8='}                                | ${'base64'}  | ${'utf8'}    | ${'hello'} | ${'utf8'}    | ${false}
        ${'aGVsbG8='}                                | ${undefined} | ${'base64'}  | ${'hello'} | ${undefined} | ${false}
        ${Buffer.from('aGVsbG8=')}                   | ${'base64'}  | ${'base64'}  | ${'hello'} | ${undefined} | ${false}
        ${Buffer.from('hello')}                      | ${'base64'}  | ${undefined} | ${'hello'} | ${undefined} | ${false}
        ${zlib.gzipSync('hello')}                    | ${undefined} | ${undefined} | ${'hello'} | ${undefined} | ${true}
        ${zlib.gzipSync('hello').toString('base64')} | ${'base64'}  | ${undefined} | ${'hello'} | ${undefined} | ${true}
    `(
        'decodeFileResource $content, file: $fileEncoding, requested: $encoding',
        async ({ content, fileEncoding, encoding, expected, textEncoding, gz }) => {
            const url = new URL('https://example.com/file.txt');
            const file = await decodeFileResource({ url, content, encoding: fileEncoding }, encoding);
            expect(file.getText()).toBe(expected);
            expect(file.encoding).toBe(textEncoding);
            expect(file.gz).toBe(gz);
            const renamed = renameFileResource(file, new URL('https://example.com/other.txt'));
            expect(renamed.gz).toBe(gz);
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

    test('fromFileResource keeps gz with an encoding', async () => {
        const url = new URL('https://example.com/file.txt');
        const file = await decodeFileResource({ url, content: zlib.gzipSync('hello') });
        expect(fromFileResource(file).gz).toBe(true);
        expect(fromFileResource(file, 'utf8').gz).toBe(true);
    });
});
