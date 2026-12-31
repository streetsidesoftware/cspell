import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

import { describe, expect, test } from 'vitest';

import type { FileResource } from '../models/FileResource.js';
import { CFileResource, decodeFileResource, fromFileResource, renameFileResource } from './CFileResource.js';
import { encodeString } from './encode-decode.js';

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
            expect(cFileResource.getText()).toBe(content.toString('base64'));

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
        const gz = zlib.gzipSync('hello');
        const gzBase64 = gz.toString('base64');

        test.each`
            comment                         | content                       | stored       | encoding     | expected
            ${'string'}                     | ${'hello'}                    | ${undefined} | ${undefined} | ${'hello'}
            ${'string'}                     | ${'hello'}                    | ${'utf16le'} | ${'utf16be'} | ${'hello'}
            ${'base64 string'}              | ${'aGVsbG8='}                 | ${'base64'}  | ${undefined} | ${'aGVsbG8='}
            ${'text'}                       | ${utf8}                       | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16LE'}                   | ${le}                         | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16BE'}                   | ${be}                         | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16LE with a BOM'}        | ${leBom}                      | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16BE with a BOM'}        | ${beBom}                      | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-8 with a BOM'}           | ${utf8Bom}                    | ${undefined} | ${undefined} | ${'hello'}
            ${'stored is not used'}         | ${le}                         | ${'utf8'}    | ${undefined} | ${'hello'}
            ${'stored is not used'}         | ${utf8}                       | ${'base64'}  | ${undefined} | ${'hello'}
            ${'passed'}                     | ${leCjk}                      | ${undefined} | ${'utf16le'} | ${'一月'}
            ${'passed, not the stored'}     | ${leCjk}                      | ${'utf8'}    | ${'utf16le'} | ${'一月'}
            ${'passed, without a BOM'}      | ${le}                         | ${undefined} | ${'utf8'}    | ${'h\0e\0l\0l\0o\0'}
            ${'passed, not the BOM'}        | ${leBom}                      | ${undefined} | ${'utf8'}    | ${'\uFFFD\uFFFDh\0e\0l\0l\0o\0'}
            ${'gzip'}                       | ${gz}                         | ${undefined} | ${undefined} | ${gzBase64}
            ${'gzip'}                       | ${gz}                         | ${'gzip'}    | ${'utf8'}    | ${gzBase64}
            ${'gzip, already decompressed'} | ${utf8}                       | ${'gzip'}    | ${undefined} | ${'hello'}
            ${'not text'}                   | ${Buffer.from([0, 255, 254])} | ${undefined} | ${undefined} | ${'\u00FF\uFFFD'}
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
    });

    describe('getBytes', () => {
        const url = new URL('https://example.com/file.txt');
        const hello = encodeString('hello');
        const gz = zlib.gzipSync('hello');
        const base64 = Buffer.from('hello').toString('base64');

        test.each`
            comment                      | content                                | encoding          | expected
            ${'text'}                    | ${'hello'}                             | ${undefined}      | ${hello}
            ${'text'}                    | ${'hello'}                             | ${'utf16le'}      | ${hello}
            ${'bytes'}                   | ${hello}                               | ${undefined}      | ${hello}
            ${'UTF-16, named'}           | ${encodeString('hello', 'utf16le')}    | ${'utf16le'}      | ${hello}
            ${'UTF-16, not named'}       | ${encodeString('hello', 'utf16le')}    | ${undefined}      | ${encodeString('hello', 'utf16le')}
            ${'base64 string'}           | ${base64}                              | ${'base64'}       | ${hello}
            ${'base64 bytes'}            | ${encodeString(base64)}                | ${'base64'}       | ${hello}
            ${'hex bytes'}               | ${encodeString('68656c6c6f')}          | ${'hex'}          | ${hello}
            ${'gzip'}                    | ${gz}                                  | ${undefined}      | ${hello}
            ${'gzip, utf8'}              | ${gz}                                  | ${'utf8'}         | ${hello}
            ${'gzip in a base64 string'} | ${gz.toString('base64')}               | ${'base64'}       | ${gz}
            ${'gzip in base64 bytes'}    | ${encodeString(gz.toString('base64'))} | ${'base64'}       | ${gz}
            ${'gzip, named'}             | ${gz.toString('base64')}               | ${'gzip, base64'} | ${hello}
            ${'compressed base64 bytes'} | ${zlib.gzipSync(base64)}               | ${'base64'}       | ${hello}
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

    test.each`
        encoding     | expected
        ${undefined} | ${{ encodingChain: 'utf8, gzip', encoding: 'base64' }}
        ${'hex'}     | ${{ encodingChain: undefined, encoding: 'hex' }}
    `('fromFileResource keeps both encoding fields or replaces both, encoding: $encoding', ({ encoding, expected }) => {
        const url = new URL('https://example.com/file.txt');
        const original = { url, content: 'aGk=', encodingChain: 'utf8, gzip', encoding: 'base64' } as const;
        const file = fromFileResource(original, encoding);
        expect({ encodingChain: file.encodingChain, encoding: file.encoding }).toEqual(expected);
    });

    test('the encoding chain is recovered from JSON', () => {
        const url = new URL('https://example.com/file.txt');
        const file = CFileResource.from({ url, content: 'aGk=', encodingChain: 'utf8, gzip', encoding: 'base64' });
        const recovered = CFileResource.fromJSON(JSON.parse(JSON.stringify(file)));
        expect(recovered.encodingChain).toBe('utf8, gzip');
        expect(recovered.encoding).toBe('base64');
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

        test('should keep the encoding chain', () => {
            const url = new URL('https://example.com/new.txt');
            const original = { url, content: 'aGk=', encodingChain: 'utf8, gzip', encoding: 'base64' } as const;
            const { encodingChain, encoding } = renameFileResource(original, url);
            expect({ encodingChain, encoding }).toEqual({ encodingChain: 'utf8, gzip', encoding: 'base64' });
        });

        test('should keep the encoding', () => {
            const url = new URL('https://example.com/new.txt');
            const file = renameFileResource({ url: new URL('file.txt', url), content: 'hello', encoding: 'utf8' }, url);
            expect(file.encoding).toBe('utf8');
        });
    });

    describe('decode', () => {
        const url = new URL('https://example.com/file.txt');
        const utf8 = encodeString('hello');
        const le = encodeString('hello', 'utf16le', false);
        const leBom = encodeString('hello', 'utf16le', true);
        const gz = zlib.gzipSync('hello');
        const base64 = (data: string | Uint8Array) => Buffer.from(data).toString('base64');

        test.each`
            comment                              | content                                    | stored                  | encoding          | expected
            ${'string'}                          | ${'hello'}                                 | ${undefined}            | ${undefined}      | ${'hello'}
            ${'string'}                          | ${'hello'}                                 | ${'utf16le'}            | ${'utf8'}         | ${'hello'}
            ${'bytes'}                           | ${utf8}                                    | ${undefined}            | ${undefined}      | ${utf8}
            ${'text'}                            | ${utf8}                                    | ${'utf8'}               | ${undefined}      | ${'hello'}
            ${'text'}                            | ${utf8}                                    | ${undefined}            | ${'utf8'}         | ${'hello'}
            ${'UTF-16 with a BOM'}               | ${leBom}                                   | ${undefined}            | ${undefined}      | ${leBom}
            ${'gzip'}                            | ${gz}                                      | ${undefined}            | ${undefined}      | ${utf8}
            ${'gzip'}                            | ${gz}                                      | ${undefined}            | ${'utf8'}         | ${'hello'}
            ${'gzip, named by the caller'}       | ${gz}                                      | ${undefined}            | ${'utf8, gzip'}   | ${'hello'}
            ${'base64'}                          | ${base64('hello')}                         | ${'base64'}             | ${undefined}      | ${utf8}
            ${'base64, named by the caller'}     | ${base64('hello')}                         | ${undefined}            | ${'base64'}       | ${utf8}
            ${'base64 twice'}                    | ${base64(base64('hello'))}                 | ${'base64'}             | ${'utf8, base64'} | ${'hello'}
            ${'base64 as UTF-16'}                | ${Buffer.from(base64('hello'), 'utf16le')} | ${'utf16le'}            | ${'base64'}       | ${utf8}
            ${'whole chain'}                     | ${base64(gz)}                              | ${'utf8, gzip, base64'} | ${undefined}      | ${'hello'}
            ${'gzip that is not named'}          | ${base64(gz)}                              | ${'base64'}             | ${undefined}      | ${gz}
            ${'gzip between the chains'}         | ${base64(gz)}                              | ${'base64'}             | ${'utf8'}         | ${'hello'}
            ${'UTF-16 as named, not as its BOM'} | ${base64(leBom)}                           | ${'base64'}             | ${'utf8'}         | ${'\uFFFD\uFFFDh\0e\0l\0l\0o\0'}
            ${'UTF-16'}                          | ${base64(le)}                              | ${'base64'}             | ${'utf16le'}      | ${'hello'}
        `('$comment, stored: $stored, passed: $encoding', async ({ content, stored, encoding, expected }) => {
            const original = CFileResource.from(url, content, stored, 'original.txt');
            const file = await original.decode(encoding);
            expect(typeof file.content).toBe(typeof expected);
            expect([...file.content]).toEqual([...expected]);
            expect(file.encoding).toBeUndefined();
            expect(file.encodingChain).toBeUndefined();
            expect(file.baseFilename).toBe('original.txt');
            expect(original.content).toBe(content);
            expect(original.encoding).toBe(stored);

            const { content: decoded } = await decodeFileResource({ url, content, encoding: stored }, encoding);
            expect(decoded).toEqual(file.content);
        });

        test.each`
            encodingChain   | encoding
            ${'utf8, gzip'} | ${'base64'}
            ${'utf8'}       | ${'base64'}
        `('decodes `encoding` before `encodingChain`: $encodingChain, $encoding', async (params) => {
            const { encodingChain, encoding } = params;
            const content = base64(encodingChain.includes('gzip') ? gz : utf8);
            const file = await decodeFileResource({ url, content, encodingChain, encoding });
            expect(file.content).toBe('hello');
            expect(file.encodingChain).toBeUndefined();
            expect(file.encoding).toBeUndefined();
        });

        test('one layer of gzip in each call', async () => {
            const file = CFileResource.from(url, zlib.gzipSync(gz));
            const once = await file.decode();
            expect(Buffer.from(once.content)).toEqual(gz);
            expect((await once.decode()).getText()).toBe('hello');
        });

        test('gives the same file resource when nothing is left to decode', async () => {
            const file = await CFileResource.from(url, gz).decode();
            expect(await file.decode()).toBe(file);
        });

        test.each`
            content    | stored       | encoding     | expected
            ${'hello'} | ${undefined} | ${'gzip'}    | ${'The content is not gzip.'}
            ${utf8}    | ${'gzip'}    | ${undefined} | ${'The content is not gzip.'}
            ${'hello'} | ${undefined} | ${'latin1'}  | ${'Unsupported encoding: latin1'}
        `('error $content, stored: $stored, passed: $encoding', async ({ content, stored, encoding, expected }) => {
            await expect(CFileResource.from(url, content, stored).decode(encoding)).rejects.toThrow(expected);
        });
    });

    describe('encode', () => {
        const url = new URL('https://example.com/file.txt');
        const utf8 = encodeString('hello');
        const leBom = encodeString('hello', 'utf16le', true);

        test.each`
            content       | stored       | encoding     | expected                    | resultChain
            ${'hello'}    | ${undefined} | ${undefined} | ${utf8}                     | ${'utf8'}
            ${'hello'}    | ${'utf16le'} | ${undefined} | ${leBom}                    | ${'utf16le'}
            ${'hello'}    | ${undefined} | ${'utf16le'} | ${leBom}                    | ${'utf16le'}
            ${'hello'}    | ${undefined} | ${'base64'}  | ${'aGVsbG8='}               | ${'utf8, base64'}
            ${'aGVsbG8='} | ${'base64'}  | ${undefined} | ${encodeString('aGVsbG8=')} | ${'base64, utf8'}
            ${leBom}      | ${'utf16le'} | ${'utf8'}    | ${utf8}                     | ${'utf8'}
        `('$content, stored: $stored, passed: $encoding', async (params) => {
            const { content, stored, encoding, expected, resultChain } = params;
            const original = CFileResource.from(url, content, stored, 'original.txt');
            const file = await original.encode(encoding);
            expect(typeof file.content).toBe(typeof expected);
            expect([...file.content]).toEqual([...expected]);
            expect(file.encoding).toBeUndefined();
            expect(file.encodingChain).toBe(resultChain);
            expect(file.baseFilename).toBe('original.txt');
            expect(original.content).toBe(content);
            expect(original.encoding).toBe(stored);
        });

        test('can be decoded again', async () => {
            const file = await CFileResource.from(url, 'hello').encode('utf16le, gzip, base64');
            expect(file.encodingChain).toBe('utf16le, gzip, base64');
            expect((await file.decode()).content).toBe('hello');
        });

        test('merges `encoding` into `encodingChain`', async () => {
            const original = fromFileResource({ url, content: 'aGVsbG8=', encodingChain: 'utf8', encoding: 'base64' });
            const file = await original.encode('utf16le, gzip');
            expect(file.encodingChain).toBe('utf8, base64, utf16le, gzip');
            expect(file.encoding).toBeUndefined();
            expect((await file.decode()).content).toBe('hello');
        });

        test('gives the same file resource when there is nothing to encode', async () => {
            const file = CFileResource.from(url, utf8);
            expect(await file.encode()).toBe(file);
        });
    });
});
