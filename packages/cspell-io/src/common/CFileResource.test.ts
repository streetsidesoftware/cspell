import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

import { describe, expect, test } from 'vitest';

import type { FileResource } from '../models/FileResource.js';
import { CFileResource, decodeFileResource, fromFileResource, renameFileResource } from './CFileResource.js';
import { encodeString, isGZipped } from './encode-decode.js';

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
    describe('JSON', () => {
        const url = new URL('https://example.com/file.txt');
        const gzipped = zlib.gzipSync('hello');

        test.each`
            name                    | content                               | encoding     | expected
            ${'text'}               | ${'hello'}                            | ${'utf16le'} | ${'hello'}
            ${'base64 text'}        | ${'aGVsbG8='}                         | ${'base64'}  | ${'aGVsbG8='}
            ${'binary in a string'} | ${'a\0\u001F\u00FF\uD800'}            | ${undefined} | ${'a\0\u001F\u00FF\uD800'}
            ${'empty string'}       | ${''}                                 | ${undefined} | ${''}
            ${'no bytes'}           | ${new Uint8Array()}                   | ${undefined} | ${{ data: '', encoding: 'utf8' }}
            ${'utf8 text'}          | ${Buffer.from('caf\u00E9')}           | ${'utf8'}    | ${{ data: 'caf\u00E9', encoding: 'utf8' }}
            ${'UTF-8 with a BOM'}   | ${Buffer.from('\uFEFFhello')}         | ${undefined} | ${{ data: '\uFEFFhello', encoding: 'utf8' }}
            ${'base64 bytes'}       | ${Buffer.from('aGVsbG8=')}            | ${'base64'}  | ${{ data: 'aGVsbG8=', encoding: 'utf8' }}
            ${'UTF-16 with a BOM'}  | ${Buffer.from('\uFEFFhi', 'utf16le')} | ${'utf16le'} | ${{ data: '//5oAGkA' }}
            ${'UTF-16, no BOM'}     | ${Buffer.from('hi', 'utf16le')}       | ${'utf16le'} | ${{ data: 'aABpAA==' }}
            ${'a zero byte'}        | ${new Uint8Array([0])}                | ${undefined} | ${{ data: 'AA==' }}
            ${'invalid UTF-8'}      | ${Buffer.from([0x68, 0xff])}          | ${'utf8'}    | ${{ data: 'aP8=' }}
            ${'gzip'}               | ${gzipped}                            | ${undefined} | ${{ data: gzipped.toString('base64') }}
        `('is recovered from JSON: $name', ({ content, encoding, expected }) => {
            const file = CFileResource.from(url, content, encoding, 'original.txt');
            const json = JSON.parse(JSON.stringify(file));
            expect(json).toEqual({ url: url.href, content: expected, encoding, baseFilename: 'original.txt' });

            const recovered = CFileResource.fromJSON(json);
            expect(recovered.url).toEqual(url);
            expect(recovered.encoding).toBe(encoding);
            expect(recovered.baseFilename).toBe('original.txt');
            expect(typeof recovered.content).toBe(typeof content);
            expect(Buffer.from(recovered.content)).toEqual(Buffer.from(content));
            if (typeof content === 'string') expect(recovered.content).toBe(content);
        });

        test('compressed content can be decoded after it is recovered', async () => {
            const json = JSON.parse(JSON.stringify(CFileResource.from(url, gzipped)));
            const decoded = await decodeFileResource(CFileResource.fromJSON(json));
            expect(decoded.getText()).toBe('hello');
        });
    });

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

        test('should replace the content of a CFileResource with an empty string', () => {
            const url = new URL('https://example.com/file.txt');
            const file = CFileResource.from(url, 'Hello, world!', 'utf8', 'original.txt');
            const empty = CFileResource.from(file, '');
            expect(empty.content).toBe('');
            expect(empty).toEqual(CFileResource.from(url, '', 'utf8', 'original.txt'));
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
            content                    | encoding
            ${'aGVsbG8='}              | ${'base64'}
            ${'68656c6c6f'}            | ${'hex'}
            ${Buffer.from('aGVsbG8=')} | ${'base64'}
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
            expect(cFileResource.content).toBe(content);
            expect(() => cFileResource.getText()).toThrowError('Compressed content must be decompressed');

            const fileData = await cFileResource.getBytes();
            expect([...fileData]).toEqual([...data]);
            expect(decoder.decode(fileData)).toBe(text);
        });
    });

    describe('getText', () => {
        const url = new URL('https://example.com/file.txt');
        const utf8 = encodeString('hello');
        const le = encodeString('hello', 'utf16le', false);
        const be = encodeString('hello', 'utf16be', false);
        const leBom = encodeString('hello', 'utf16le', true);
        const beBom = encodeString('hello', 'utf16be', true);
        const utf8Bom = encodeString('\uFEFFhello');
        // The first character is `00 4E`, which looks like UTF-16BE.
        const leCjk = encodeString('一月', 'utf16le', false);
        const toBase64 = (data: Uint8Array) => Buffer.from(data).toString('base64');
        const toBase64Bytes = (data: Uint8Array) => encodeString(toBase64(data));

        test.each`
            comment                                | content                 | stored         | encoding     | expected
            ${'text'}                              | ${'hello'}              | ${undefined}   | ${undefined} | ${'hello'}
            ${'text'}                              | ${'hello'}              | ${undefined}   | ${'utf16be'} | ${'hello'}
            ${'text'}                              | ${'hello'}              | ${'utf16le'}   | ${'utf16be'} | ${'hello'}
            ${'unknown, not UTF-16'}               | ${utf8}                 | ${undefined}   | ${undefined} | ${'hello'}
            ${'unknown, UTF-16LE'}                 | ${le}                   | ${undefined}   | ${undefined} | ${'hello'}
            ${'unknown, UTF-16BE'}                 | ${be}                   | ${undefined}   | ${undefined} | ${'hello'}
            ${'unknown, passed'}                   | ${leCjk}                | ${undefined}   | ${'utf16le'} | ${'一月'}
            ${'stored'}                            | ${leCjk}                | ${'utf16le'}   | ${undefined} | ${'一月'}
            ${'stored, not the one passed'}        | ${leCjk}                | ${'utf16le'}   | ${'utf8'}    | ${'一月'}
            ${'stored, not the one passed'}        | ${utf8}                 | ${'utf8'}      | ${'utf16be'} | ${'hello'}
            ${'stored utf8 is not guessed'}        | ${le}                   | ${'utf8'}      | ${undefined} | ${'h\0e\0l\0l\0o\0'}
            ${'passed utf8 is not guessed'}        | ${le}                   | ${undefined}   | ${'utf8'}    | ${'h\0e\0l\0l\0o\0'}
            ${'BOM'}                               | ${leBom}                | ${undefined}   | ${undefined} | ${'hello'}
            ${'BOM, not the one stored'}           | ${leBom}                | ${'utf8'}      | ${undefined} | ${'hello'}
            ${'BOM, not the one stored'}           | ${beBom}                | ${'utf16le'}   | ${undefined} | ${'hello'}
            ${'BOM, not the one passed'}           | ${beBom}                | ${undefined}   | ${'utf16le'} | ${'hello'}
            ${'UTF-8 BOM, not the one stored'}     | ${utf8Bom}              | ${'utf16le'}   | ${undefined} | ${'hello'}
            ${'base64 string'}                     | ${'aGVsbG8='}           | ${'base64'}    | ${undefined} | ${'hello'}
            ${'base64url string'}                  | ${'aGVsbG8'}            | ${'base64url'} | ${undefined} | ${'hello'}
            ${'hex string'}                        | ${'68656c6c6f'}         | ${'hex'}       | ${undefined} | ${'hello'}
            ${'base64 bytes'}                      | ${toBase64Bytes(utf8)}  | ${'base64'}    | ${undefined} | ${'hello'}
            ${'hex bytes'}                         | ${encodeString('6869')} | ${'hex'}       | ${undefined} | ${'hi'}
            ${'UTF-16 behind base64'}              | ${toBase64(le)}         | ${'base64'}    | ${undefined} | ${'hello'}
            ${'UTF-16 behind base64, passed'}      | ${toBase64(leCjk)}      | ${'base64'}    | ${'utf16le'} | ${'一月'}
            ${'UTF-16 behind base64, passed'}      | ${toBase64Bytes(leCjk)} | ${'base64'}    | ${'utf16le'} | ${'一月'}
            ${'BOM behind base64, not the passed'} | ${toBase64(beBom)}      | ${'base64'}    | ${'utf16le'} | ${'hello'}
        `('$comment, stored: $stored, passed: $encoding', ({ content, stored, encoding, expected }) => {
            const file = CFileResource.from({ url, content, encoding: stored });
            expect(file.getText(encoding)).toBe(expected);
            expect(file.content).toBe(content);
            expect(file.encoding).toBe(stored);
        });

        test('a call does not change the result of the next one', () => {
            const file = CFileResource.from({ url, content: leCjk });
            const text = file.getText();
            expect(text).not.toBe('一月');
            expect(file.getText('utf16le')).toBe('一月');
            expect(file.getText()).toBe(text);
        });

        test('compressed content behind base64 is not decompressed', () => {
            const file = CFileResource.from({ url, content: toBase64(zlib.gzipSync('hello')), encoding: 'base64' });
            expect(() => file.getText()).toThrow('Compressed content must be decompressed');
        });
    });

    describe('getBytes', () => {
        const url = new URL('https://example.com/file.txt');
        const hello = encodeString('hello');
        const gz = zlib.gzipSync('hello');
        const base64 = Buffer.from('hello').toString('base64');

        test.each`
            comment                      | content                                | encoding     | expected
            ${'text'}                    | ${'hello'}                             | ${undefined} | ${hello}
            ${'text'}                    | ${'hello'}                             | ${'utf16le'} | ${encodeString('hello', 'utf16le')}
            ${'bytes'}                   | ${hello}                               | ${undefined} | ${hello}
            ${'bytes'}                   | ${encodeString('hello', 'utf16le')}    | ${'utf16le'} | ${encodeString('hello', 'utf16le')}
            ${'base64 string'}           | ${base64}                              | ${'base64'}  | ${hello}
            ${'base64 bytes'}            | ${encodeString(base64)}                | ${'base64'}  | ${hello}
            ${'hex bytes'}               | ${encodeString('68656c6c6f')}          | ${'hex'}     | ${hello}
            ${'gzip'}                    | ${gz}                                  | ${undefined} | ${hello}
            ${'gzip, utf8'}              | ${gz}                                  | ${'utf8'}    | ${hello}
            ${'gzip in a base64 string'} | ${gz.toString('base64')}               | ${'base64'}  | ${hello}
            ${'gzip in base64 bytes'}    | ${encodeString(gz.toString('base64'))} | ${'base64'}  | ${hello}
            ${'compressed base64 bytes'} | ${zlib.gzipSync(base64)}               | ${'base64'}  | ${hello}
        `('$comment, encoding: $encoding', async ({ content, encoding, expected }) => {
            const file = CFileResource.from({ url, content, encoding });
            const bytes = await file.getBytes();
            expect([...bytes]).toEqual([...expected]);
            expect(await file.getBytes()).toBe(bytes);
            expect(file.content).toBe(content);
        });

        test('bytes that need no decoding are not copied', async () => {
            expect(await CFileResource.from({ url, content: hello }).getBytes()).toBe(hello);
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

    test('should take the base filename from a data URL', () => {
        const url = new URL('data:text/plain;filename=hello.txt,hello');
        expect(CFileResource.from({ url, content: 'hello' }).baseFilename).toBe('hello.txt');
    });

    describe('renameFileResource', () => {
        test.each`
            newUrl                                      | baseFilename     | expected
            ${'https://example.com/new.txt'}            | ${undefined}     | ${'new.txt'}
            ${'https://example.com/new.txt'}            | ${'renamed.txt'} | ${'renamed.txt'}
            ${'https://example.com/'}                   | ${undefined}     | ${'original.txt'}
            ${'data:text/plain,hello'}                  | ${undefined}     | ${'original.txt'}
            ${'data:text/plain,hello'}                  | ${'renamed.txt'} | ${'renamed.txt'}
            ${'data:text/plain;filename=new.txt,hello'} | ${undefined}     | ${'new.txt'}
        `('to $newUrl, baseFilename: $baseFilename', ({ newUrl, baseFilename, expected }) => {
            const url = new URL(newUrl);
            const original = new FileWithGetters(new URL('https://example.com/file.txt'));
            const file = renameFileResource(original, url, baseFilename);
            expect(file.url).toBe(url);
            expect(file.content).toBe('hello');
            expect(file.baseFilename).toBe(expected);
        });

        test('should keep the encoding', () => {
            const url = new URL('https://example.com/new.txt');
            const file = renameFileResource({ url: new URL('file.txt', url), content: 'hello', encoding: 'utf8' }, url);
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

    describe('decodeFileResource, the encoding of the text', () => {
        const url = new URL('https://example.com/file.txt');
        const utf8 = encodeString('hello');
        const le = encodeString('hello', 'utf16le', false);
        const leBom = encodeString('hello', 'utf16le', true);
        const beBom = encodeString('hello', 'utf16be', true);
        const base64InUtf16 = encodeString('aGVsbG8=', 'utf16le', false);
        const base64 = (data: Uint8Array) => Buffer.from(data).toString('base64');

        test.each`
            comment                      | content          | stored       | encoding      | expected   | textEncoding
            ${'different'}               | ${le}            | ${'utf16le'} | ${'utf8'}     | ${'hello'} | ${'utf8'}
            ${'different'}               | ${utf8}          | ${'utf8'}    | ${'utf16be'}  | ${'hello'} | ${'utf16be'}
            ${'different, already text'} | ${'hello'}       | ${'utf16le'} | ${'utf8'}     | ${'hello'} | ${'utf8'}
            ${'same'}                    | ${le}            | ${'utf16le'} | ${'utf16le'}  | ${le}      | ${'utf16le'}
            ${'same, other name'}        | ${le}            | ${'utf16le'} | ${'utf-16le'} | ${le}      | ${'utf-16le'}
            ${'only stored'}             | ${le}            | ${'utf16le'} | ${undefined}  | ${le}      | ${'utf16le'}
            ${'only passed'}             | ${le}            | ${undefined} | ${'utf16le'}  | ${le}      | ${'utf16le'}
            ${'BOM, not the passed'}     | ${leBom}         | ${undefined} | ${'utf8'}     | ${'hello'} | ${'utf8'}
            ${'BOM, not the stored'}     | ${beBom}         | ${'utf8'}    | ${undefined}  | ${'hello'} | ${'utf8'}
            ${'BOM, the passed'}         | ${leBom}         | ${undefined} | ${'utf16le'}  | ${leBom}   | ${'utf16le'}
            ${'BOM, unknown'}            | ${leBom}         | ${undefined} | ${undefined}  | ${leBom}   | ${undefined}
            ${'BOM behind base64'}       | ${base64(leBom)} | ${'base64'}  | ${'utf8'}     | ${'hello'} | ${'utf8'}
            ${'base64 in UTF-16'}        | ${base64InUtf16} | ${'utf16le'} | ${'base64'}   | ${utf8}    | ${undefined}
        `(
            '$comment, stored: $stored, passed: $encoding',
            async ({ content, stored, encoding, expected, textEncoding }) => {
                const file = await decodeFileResource({ url, content, encoding: stored }, encoding);
                expect(typeof file.content).toBe(typeof expected);
                expect([...file.content]).toEqual([...expected]);
                expect(file.encoding).toBe(textEncoding);
            },
        );

        test('getBytes gives the text in the new encoding', async () => {
            const file = await decodeFileResource({ url, content: le, encoding: 'utf16le' }, 'utf8');
            expect(await file.getBytes()).toEqual(utf8);
            expect(file.getText()).toBe('hello');
        });
    });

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
