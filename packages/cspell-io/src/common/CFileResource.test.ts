import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

import { describe, expect, test } from 'vitest';

import type { FileResource } from '../models/FileResource.js';
import { CFileResource, createTextFileResource, decodeFileResource, renameFileResource } from './CFileResource.js';
import { encodeString } from './encode-decode.js';

const gzip = promisify(zlib.gzip);

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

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

        test('the encoding chain is recovered from JSON', () => {
            const file = CFileResource.from({ url, content: 'aGk=', encodingChain: 'utf8, gzip', encoding: 'base64' });
            const recovered = CFileResource.fromJSON(JSON.parse(JSON.stringify(file)));
            expect(recovered).toEqual(oc({ encodingChain: 'utf8, gzip', encoding: 'base64' }));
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

        test('should keep the encoding chain with new content', () => {
            const reference = { url: new URL('https://example.com/file.txt'), encodingChain: 'utf8, gzip' } as const;
            const file = CFileResource.from(reference, 'hello');
            expect(file.encodingChain).toBe('utf8, gzip');
            expect(CFileResource.from(file, 'hi').encodingChain).toBe('utf8, gzip');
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
            expect(cFileResource.getText()).toBe(Buffer.from(content).toString('base64'));

            const fileData = await cFileResource.getBytes();
            expect([...fileData]).toEqual([...data]);
            expect(decoder.decode(fileData)).toBe(text);
        });
    });

    test.each`
        change
        ${{}}
        ${{ content: '' }}
        ${{ url: new URL('https://example.com/new.txt'), baseFilename: 'new.txt' }}
        ${{ encoding: undefined, encodingChain: 'utf8' }}
    `('with $change', ({ change }) => {
        const values = {
            url: new URL('https://example.com/file.txt'),
            content: 'aGk=',
            encodingChain: 'utf8, gzip',
            encoding: 'base64',
            baseFilename: 'original.txt',
        } as const;
        const file = CFileResource.from(values);
        const changed = file.with(change);
        expect(changed).toBeInstanceOf(CFileResource);
        expect(changed).not.toBe(file);
        expect({ ...changed }).toEqual({ ...values, ...change });
        expect({ ...file }).toEqual(values);
    });

    test('with a new URL sets the base filename only if there is none', () => {
        const url = new URL('file:///new.txt');
        const file = CFileResource.from(new URL('data:text/plain,hi'), 'hi');
        expect(file.baseFilename).toBeUndefined();
        expect(file.with({ url }).baseFilename).toBe('new.txt');
        expect(file.with({ baseFilename: 'a.txt' }).with({ url }).baseFilename).toBe('a.txt');
    });

    describe('getText', () => {
        const url = new URL('https://example.com/file.txt');
        const utf8 = encodeString('hello');
        const le = encodeString('hello', 'utf16le', false);
        const be = encodeString('hello', 'utf16be', false);
        const leBom = encodeString('hello', 'utf16le', true);
        const beBom = encodeString('hello', 'utf16be', true);
        // The first character is `00 4E`, which looks like UTF-16BE.
        const leCjk = encodeString('一月', 'utf16le', false);
        const gz = zlib.gzipSync('hello');
        const gzBase64 = gz.toString('base64');

        test.each`
            comment                     | content       | stored       | encoding     | expected
            ${'string'}                 | ${'hello'}    | ${undefined} | ${undefined} | ${'hello'}
            ${'string'}                 | ${'hello'}    | ${undefined} | ${'utf16be'} | ${'hello'}
            ${'string, still base64'}   | ${'aGVsbG8='} | ${'base64'}  | ${undefined} | ${'aGVsbG8='}
            ${'utf8 bytes'}             | ${utf8}       | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16LE'}               | ${le}         | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16BE'}               | ${be}         | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16LE with a BOM'}    | ${leBom}      | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16BE with a BOM'}    | ${beBom}      | ${undefined} | ${undefined} | ${'hello'}
            ${'UTF-16LE, named'}        | ${leCjk}      | ${undefined} | ${'utf16le'} | ${'一月'}
            ${'named, not detected'}    | ${le}         | ${undefined} | ${'utf8'}    | ${'h\0e\0l\0l\0o\0'}
            ${'named, not the BOM'}     | ${leBom}      | ${undefined} | ${'utf8'}    | ${'\uFFFD\uFFFDh\0e\0l\0l\0o\0'}
            ${'the stored is not used'} | ${utf8}       | ${'utf16le'} | ${undefined} | ${'hello'}
            ${'gzip'}                   | ${gz}         | ${undefined} | ${undefined} | ${gzBase64}
            ${'gzip'}                   | ${gz}         | ${undefined} | ${'utf8'}    | ${gzBase64}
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
        const le = encodeString('hello', 'utf16le');
        const gz = zlib.gzipSync('hello');
        const base64 = Buffer.from('hello').toString('base64');

        test.each`
            comment                      | content                       | encodingChain   | encoding     | expected
            ${'text'}                    | ${'hello'}                    | ${undefined}    | ${undefined} | ${hello}
            ${'text'}                    | ${'hello'}                    | ${undefined}    | ${'utf16le'} | ${hello}
            ${'bytes'}                   | ${hello}                      | ${undefined}    | ${undefined} | ${hello}
            ${'UTF-16'}                  | ${le}                         | ${undefined}    | ${undefined} | ${le}
            ${'UTF-16, named'}           | ${le}                         | ${undefined}    | ${'utf16le'} | ${hello}
            ${'base64 string'}           | ${base64}                     | ${undefined}    | ${'base64'}  | ${hello}
            ${'base64 bytes'}            | ${encodeString(base64)}       | ${undefined}    | ${'base64'}  | ${hello}
            ${'hex bytes'}               | ${encodeString('68656c6c6f')} | ${undefined}    | ${'hex'}     | ${hello}
            ${'gzip'}                    | ${gz}                         | ${undefined}    | ${undefined} | ${hello}
            ${'gzip, utf8'}              | ${gz}                         | ${undefined}    | ${'utf8'}    | ${hello}
            ${'gzip in base64'}          | ${gz.toString('base64')}      | ${undefined}    | ${'base64'}  | ${gz}
            ${'gzip in base64, named'}   | ${gz.toString('base64')}      | ${'utf8, gzip'} | ${'base64'}  | ${hello}
            ${'compressed base64 bytes'} | ${zlib.gzipSync(base64)}      | ${undefined}    | ${'base64'}  | ${hello}
        `('$comment, $encodingChain + $encoding', async ({ content, encodingChain, encoding, expected }) => {
            const file = CFileResource.from({ url, content, encodingChain, encoding });
            const bytes = await file.getBytes();
            expect([...bytes]).toEqual([...expected]);
            expect(await file.getBytes()).toBe(bytes);
            expect(file.content).toBe(content);
        });

        test('bytes that need no decoding are not copied', async () => {
            expect(await CFileResource.from({ url, content: hello }).getBytes()).toBe(hello);
        });
    });

    describe('createTextFileResource', () => {
        test('should create a CFileResource from a FileResource', () => {
            // Arrange

            const content = 'Hello, world!';

            const fileResource = {
                url: new URL('https://example.com/file.txt'),
                content: Buffer.from(content),
                encoding: 'utf8',
            } as const;

            // Act
            const cFileResource = createTextFileResource(fileResource);

            // Assert
            expect(cFileResource.url).toEqual(fileResource.url);
            expect(cFileResource.content).toEqual(fileResource.content);
            expect(cFileResource.getText()).toEqual(content);
            expect(cFileResource.encoding).toEqual(fileResource.encoding);
            expect(cFileResource.baseFilename).toBe('file.txt');
        });

        test.each`
            encodingChain
            ${undefined}
            ${'utf8, gzip'}
        `('should accept a file resource with getters, encodingChain: $encodingChain', ({ encodingChain }) => {
            const url = new URL('https://example.com/file.txt');
            const file = createTextFileResource(new FileWithGetters(url), encodingChain);
            expect(file.url).toBe(url);
            expect(file.getText()).toBe('hello');
            expect(file.encoding).toBeUndefined();
            expect(file.encodingChain).toBe(encodingChain);
            expect(file.baseFilename).toBe('original.txt');
        });
    });

    test.each`
        chain             | encoding     | given           | expectedChain
        ${'gzip, base64'} | ${'utf8'}    | ${undefined}    | ${'gzip, base64'}
        ${undefined}      | ${undefined} | ${'utf8'}       | ${'utf8'}
        ${undefined}      | ${'base64'}  | ${'utf8, gzip'} | ${'utf8, gzip'}
        ${'gzip, base64'} | ${undefined} | ${'utf8'}       | ${'utf8, gzip, base64'}
        ${'gzip'}         | ${'base64'}  | ${'utf8'}       | ${'utf8, gzip'}
    `('createTextFileResource adds $given to $chain + $encoding', ({ chain, encoding, given, expectedChain }) => {
        const url = new URL('https://example.com/file.txt');
        const file = createTextFileResource({ url, content: 'aGk=', encodingChain: chain, encoding }, given);
        expect(file).toEqual(oc({ encodingChain: expectedChain, encoding }));
    });

    test('createTextFileResource adds encodings that are used to decode', async () => {
        const content = zlib.gzipSync('hello').toString('base64');
        const url = new URL('https://example.com/file.txt');
        const file = createTextFileResource({ url, content, encoding: 'base64' }, 'utf8, gzip');
        expect((await file.decode()).content).toBe('hello');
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

        test('should keep the encodings', () => {
            const url = new URL('https://example.com/new.txt');
            const original = { url, content: 'aGk=', encodingChain: 'utf8, gzip', encoding: 'base64' } as const;
            const file = renameFileResource(original, url);
            expect(file).toEqual(oc({ encodingChain: 'utf8, gzip', encoding: 'base64' }));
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
            comment                        | content                                | chain                | encoding     | given             | expected
            ${'string'}                    | ${'hello'}                             | ${undefined}         | ${undefined} | ${undefined}      | ${'hello'}
            ${'string'}                    | ${'hello'}                             | ${undefined}         | ${'utf16le'} | ${undefined}      | ${'hello'}
            ${'bytes'}                     | ${utf8}                                | ${undefined}         | ${undefined} | ${undefined}      | ${utf8}
            ${'text'}                      | ${utf8}                                | ${undefined}         | ${'utf8'}    | ${undefined}      | ${'hello'}
            ${'text'}                      | ${utf8}                                | ${undefined}         | ${undefined} | ${'utf8'}         | ${'hello'}
            ${'UTF-16 is not text'}        | ${leBom}                               | ${undefined}         | ${undefined} | ${undefined}      | ${leBom}
            ${'gzip'}                      | ${gz}                                  | ${undefined}         | ${undefined} | ${undefined}      | ${utf8}
            ${'gzip'}                      | ${gz}                                  | ${undefined}         | ${undefined} | ${'utf8'}         | ${'hello'}
            ${'gzip, named'}               | ${gz}                                  | ${undefined}         | ${undefined} | ${'utf8, gzip'}   | ${'hello'}
            ${'gzip twice'}                | ${zlib.gzipSync(gz)}                   | ${undefined}         | ${undefined} | ${undefined}      | ${gz}
            ${'whole chain'}               | ${base64(gz)}                          | ${'utf8, gzip'}      | ${'base64'}  | ${undefined}      | ${'hello'}
            ${'whole chain'}               | ${base64(gz)}                          | ${'gzip, base64'}    | ${undefined} | ${'utf8'}         | ${'hello'}
            ${'gzip in base64'}            | ${base64(gz)}                          | ${undefined}         | ${'base64'}  | ${undefined}      | ${gz}
            ${'gzip between the chains'}   | ${base64(gz)}                          | ${undefined}         | ${'base64'}  | ${'utf8'}         | ${'hello'}
            ${'base64'}                    | ${'aGVsbG8='}                          | ${undefined}         | ${undefined} | ${'base64'}       | ${utf8}
            ${'base64 twice'}              | ${base64('aGVsbG8=')}                  | ${undefined}         | ${'base64'}  | ${'utf8, base64'} | ${'hello'}
            ${'base64 in UTF-16'}          | ${encodeString('aGVsbG8=', 'utf16le')} | ${undefined}         | ${'base64'}  | ${undefined}      | ${utf8}
            ${'base64 in UTF-16, named'}   | ${Buffer.from('aGVsbG8=', 'utf16le')}  | ${'base64, utf16le'} | ${undefined} | ${undefined}      | ${utf8}
            ${'UTF-16 in base64'}          | ${base64(le)}                          | ${undefined}         | ${'base64'}  | ${'utf16le'}      | ${'hello'}
            ${'the BOM does not override'} | ${base64(leBom)}                       | ${undefined}         | ${'base64'}  | ${'utf8'}         | ${'\uFFFD\uFFFDh\0e\0l\0l\0o\0'}
        `('$comment, $chain + $encoding, given: $given', async ({ content, chain, encoding, given, expected }) => {
            const original = createTextFileResource({
                url,
                content,
                encodingChain: chain,
                encoding,
                baseFilename: 'a.txt',
            });
            const file = await original.decode(given);
            expect(typeof file.content).toBe(typeof expected);
            expect([...file.content]).toEqual([...expected]);
            expect(file).toEqual(oc({ encodingChain: undefined, encoding: undefined, baseFilename: 'a.txt' }));
            expect(original).toEqual(oc({ content, encodingChain: chain, encoding }));
        });

        test('keeps the content when there is nothing to decode', async () => {
            const file = await CFileResource.from(url, gz).decode();
            expect((await file.decode()).content).toBe(file.content);
        });

        test.each`
            content    | given           | expected
            ${'hello'} | ${'gzip'}       | ${'The content is not gzip.'}
            ${utf8}    | ${'utf8, gzip'} | ${'The content is not gzip.'}
            ${'hello'} | ${'latin1'}     | ${'Unsupported encoding: latin1'}
        `('error for $content, given: $given', async ({ content, given, expected }) => {
            await expect(CFileResource.from(url, content).decode(given)).rejects.toThrow(expected);
        });

        test('decodeFileResource decodes any file resource', async () => {
            const file = await decodeFileResource({ url, content: base64(gz), encoding: 'base64' }, 'utf8, gzip');
            expect(file.content).toBe('hello');
        });
    });

    describe('encode', () => {
        const url = new URL('https://example.com/file.txt');
        const utf8 = encodeString('hello');
        const le = encodeString('hello', 'utf16le');

        test.each`
            content       | chain        | encoding     | given        | expected                    | expectedChain
            ${'hello'}    | ${undefined} | ${undefined} | ${undefined} | ${utf8}                     | ${'utf8'}
            ${'hello'}    | ${undefined} | ${'utf16le'} | ${undefined} | ${le}                       | ${'utf16le'}
            ${'aGVsbG8='} | ${'utf8'}    | ${'base64'}  | ${undefined} | ${encodeString('aGVsbG8=')} | ${'utf8, base64, utf8'}
            ${utf8}       | ${undefined} | ${'utf8'}    | ${undefined} | ${utf8}                     | ${'utf8'}
            ${'hello'}    | ${undefined} | ${undefined} | ${'base64'}  | ${'aGVsbG8='}               | ${'utf8, base64'}
            ${le}         | ${undefined} | ${'utf16le'} | ${'utf8'}    | ${utf8}                     | ${'utf8'}
            ${utf8}       | ${undefined} | ${undefined} | ${'utf16le'} | ${utf8}                     | ${'utf16le'}
        `('$content, $chain + $encoding, given: $given', async (params) => {
            const { content, chain, encoding, given, expected, expectedChain } = params;
            const original = createTextFileResource({
                url,
                content,
                encodingChain: chain,
                encoding,
                baseFilename: 'a.txt',
            });
            const file = await original.encode(given);
            expect(typeof file.content).toBe(typeof expected);
            expect([...file.content]).toEqual([...expected]);
            expect(file).toEqual(oc({ encodingChain: expectedChain, encoding: undefined, baseFilename: 'a.txt' }));
            expect(original).toEqual(oc({ content, encodingChain: chain, encoding }));
        });

        test.each`
            encoding     | given
            ${undefined} | ${'utf8, gzip, base64'}
            ${undefined} | ${'utf16le, gzip'}
            ${'utf16be'} | ${'gzip, hex'}
        `('decode undoes it: $encoding, $given', async ({ encoding, given }) => {
            const file = await createTextFileResource({ url, content: 'hello', encoding }).encode(given);
            expect((await file.decode()).content).toBe('hello');
        });

        test('keeps the content when there is nothing to encode', async () => {
            const file = CFileResource.from(url, utf8);
            expect((await file.encode()).content).toBe(utf8);
        });
    });
});
