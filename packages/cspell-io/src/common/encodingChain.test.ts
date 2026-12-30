/* eslint-disable unicorn/text-encoding-identifier-case */
import { gunzipSync, gzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import type { EncodingChain } from '../models/BufferEncoding.js';
import type { DecodableTextFileResource, FileResourceContent } from '../models/FileResource.js';
import { fromFileResource } from './CFileResource.js';
import { encodeString } from './encode-decode.js';

const url = new URL('https://example.com/file.txt');
const text = 'Hello, 文 🦄';

const utf8 = encodeString(text);
const utf8Bom = encodeString('\uFEFF' + text);
const le = encodeString(text, 'utf16le', false);
const leBom = encodeString(text, 'utf16le', true);
const be = encodeString(text, 'utf16be', false);
const beBom = encodeString(text, 'utf16be', true);
// The first character is `00 4E`, which looks like UTF-16BE.
const leCjk = encodeString('一月', 'utf16le', false);
/** Bytes that aren't text. */
const data = new Uint8Array([0, 1, 0xff, 0x80, 0x1f, 0x8b]);

describe('decode', () => {
    test.each`
        comment                                      | content                         | stored                        | encoding        | expected
        ${'compressed text, as base64'}              | ${base64(gz(utf8))}             | ${'utf8, gzip, base64'}       | ${undefined}    | ${text}
        ${'spaces are optional'}                     | ${base64(gz(utf8))}             | ${'utf8,gzip,base64'}         | ${undefined}    | ${text}
        ${'compressed text, as base64'}              | ${base64(gz(utf8))}             | ${'gzip, base64'}             | ${'utf8'}       | ${text}
        ${'compressed text, as base64'}              | ${base64(gz(utf8))}             | ${'gzip, base64'}             | ${undefined}    | ${utf8}
        ${'compressed text, as base64'}              | ${base64(gz(utf8))}             | ${'base64'}                   | ${undefined}    | ${gz(utf8)}
        ${'compressed text, as base64'}              | ${base64(gz(utf8))}             | ${'base64'}                   | ${'utf8'}       | ${text}
        ${'compressed text, as base64'}              | ${base64(gz(utf8))}             | ${'base64'}                   | ${'utf8, gzip'} | ${text}
        ${'gzip is implicit between the two chains'} | ${base64(gz(be))}               | ${'base64'}                   | ${'utf16be'}    | ${text}
        ${'base64 in compressed text'}               | ${gz(base64(data))}             | ${undefined}                  | ${'base64'}     | ${data}
        ${'compressed data'}                         | ${gz(data)}                     | ${undefined}                  | ${undefined}    | ${data}
        ${'a string, no encoding'}                   | ${base64(data)}                 | ${undefined}                  | ${'base64'}     | ${data}
        ${'base64url'}                               | ${'-_8'}                        | ${'base64url'}                | ${undefined}    | ${new Uint8Array([0xfb, 0xff])}
        ${'hex'}                                     | ${hex(data)}                    | ${'hex'}                      | ${undefined}    | ${data}
        ${'the bytes of base64'}                     | ${ascii(base64(data))}          | ${'base64'}                   | ${undefined}    | ${data}
        ${'base64 in UTF-16'}                        | ${asUtf16(base64(utf8), false)} | ${'base64, utf16le'}          | ${undefined}    | ${utf8}
        ${'base64 in UTF-16, BOM'}                   | ${asUtf16(base64(utf8), true)}  | ${'base64'}                   | ${undefined}    | ${utf8}
        ${'base64 in UTF-16, no BOM'}                | ${asUtf16(base64(utf8), false)} | ${'base64'}                   | ${undefined}    | ${utf8}
        ${'base64 in UTF-16, BOM'}                   | ${asUtf16(base64(utf8), true)}  | ${'base64, utf8'}             | ${undefined}    | ${utf8}
        ${'base64 in UTF-16, no BOM'}                | ${asUtf16(base64(utf8), false)} | ${'base64, utf8'}             | ${undefined}    | ${utf8}
        ${'more than three encodings'}               | ${ascii(base64(gz(utf8)))}      | ${'utf8, gzip, base64, utf8'} | ${undefined}    | ${text}
    `('$comment, stored: $stored, passed: $encoding', async ({ content, stored, encoding, expected }) => {
        const file = resource(content, stored);
        const decoded = await file.decode(encoding);
        expectContent(decoded, expected);
        expect(decoded.encoding).toBeUndefined();
        expect(decoded.url).toBe(url);
        expect(decoded.baseFilename).toBe('original.txt');
        // The original isn't changed.
        expect(file.content).toBe(content);
        expect(file.encoding).toBe(stored);
    });

    test.each`
        comment                                | content          | stored       | encoding      | expected
        ${'no text encoding'}                  | ${leBom}         | ${undefined} | ${undefined}  | ${leBom}
        ${'no text encoding'}                  | ${base64(leBom)} | ${'base64'}  | ${undefined}  | ${leBom}
        ${'BOM overrides utf8'}                | ${base64(leBom)} | ${'base64'}  | ${'utf8'}     | ${text}
        ${'BOM overrides utf8'}                | ${beBom}         | ${'utf-8'}   | ${undefined}  | ${text}
        ${'BOM overrides utf16le'}             | ${beBom}         | ${'utf16le'} | ${undefined}  | ${text}
        ${'UTF-8 BOM overrides utf16le'}       | ${utf8Bom}       | ${undefined} | ${'utf16le'}  | ${text}
        ${'null bytes override utf8'}          | ${le}            | ${'utf8'}    | ${undefined}  | ${text}
        ${'null bytes override utf-8'}         | ${be}            | ${undefined} | ${'utf-8'}    | ${text}
        ${'null bytes do not override UTF-16'} | ${leCjk}         | ${'utf16le'} | ${undefined}  | ${'一月'}
        ${'null bytes do not override UTF-16'} | ${leCjk}         | ${undefined} | ${'utf-16le'} | ${'一月'}
        ${'a string is preserved'}             | ${text}          | ${'utf16le'} | ${undefined}  | ${text}
        ${'a string is preserved'}             | ${text}          | ${undefined} | ${'utf8'}     | ${text}
    `('text, $comment, stored: $stored, passed: $encoding', async ({ content, stored, encoding, expected }) => {
        const decoded = await resource(content, stored).decode(encoding);
        expectContent(decoded, expected);
        expect(decoded.encoding).toBeUndefined();
    });

    test.each`
        content | stored          | expected
        ${utf8} | ${'utf8, gzip'} | ${text}
        ${text} | ${'utf8, gzip'} | ${text}
        ${data} | ${'gzip'}       | ${data}
        ${data} | ${'gzip, gzip'} | ${data}
    `('skip gzip when the content is not compressed: $stored', async ({ content, stored, expected }) => {
        expectContent(await resource(content, stored).decode(), expected);
    });

    test('one layer of gzip is implicit at the end of each chain', async () => {
        const three = gz(gz(gz(data)));
        const one = await resource(three).decode();
        expectContent(one, gz(gz(data)));
        const two = await one.decode();
        expectContent(two, gz(data));
        expectContent(await two.decode(), data);

        // A `gzip` in the chain is the same layer as the implicit one.
        expectContent(await resource(three, 'gzip').decode(), gz(gz(data)));
        expectContent(await resource(three, 'gzip, gzip').decode(), gz(data));
        expectContent(await resource(three, 'gzip').decode('gzip'), gz(data));
    });

    test('gzip is not detected between two encodings of a chain', async () => {
        const decoded = await resource(base64(gz(utf8)), 'utf8, base64').decode();
        expect(decoded.content).toBe(new TextDecoder().decode(gz(utf8)));
    });

    test('a file resource that is already decoded is returned as it is', async () => {
        for (const content of [text, data]) {
            const file = resource(content);
            expect(await file.decode()).toBe(file);
        }
    });

    test('damaged compressed content is an error', async () => {
        await expect(resource(gz(utf8).subarray(0, 12)).decode()).rejects.toThrow();
    });
});

describe('encode', () => {
    test.each`
        comment                               | content                        | stored                     | encoding                               | expected                              | expectedEncoding
        ${'a string'}                         | ${text}                        | ${undefined}               | ${undefined}                           | ${utf8}                               | ${'utf8'}
        ${'a string'}                         | ${text}                        | ${'utf16le'}               | ${undefined}                           | ${leBom}                              | ${'utf16le'}
        ${'a base64 string'}                  | ${base64(gz(utf8))}            | ${'gzip, base64'}          | ${undefined}                           | ${ascii(base64(gz(utf8)))}            | ${'gzip, base64, utf8'}
        ${'a string'}                         | ${text}                        | ${undefined}               | ${'utf16le'}                           | ${leBom}                              | ${'utf16le'}
        ${'a string'}                         | ${text}                        | ${undefined}               | ${'utf16be'}                           | ${beBom}                              | ${'utf16be'}
        ${'a string'}                         | ${text}                        | ${undefined}               | ${'base64'}                            | ${base64(utf8)}                       | ${'utf8, base64'}
        ${'a string'}                         | ${text}                        | ${'utf16le'}               | ${'hex'}                               | ${hex(leBom)}                         | ${'utf16le, hex'}
        ${'a string'}                         | ${text}                        | ${undefined}               | ${'base64, hex'}                       | ${hex(ascii(base64(utf8)))}           | ${'utf8, base64, utf8, hex'}
        ${'bytes, only labeled'}              | ${le}                          | ${undefined}               | ${'utf16le'}                           | ${le}                                 | ${'utf16le'}
        ${'bytes, only labeled'}              | ${data}                        | ${'gzip'}                  | ${'utf8'}                              | ${data}                               | ${'gzip, utf8'}
        ${'bytes, labeled, then converted'}   | ${utf8}                        | ${undefined}               | ${'utf8, utf16le'}                     | ${leBom}                              | ${'utf16le'}
        ${'data'}                             | ${data}                        | ${undefined}               | ${'base64url'}                         | ${'AAH_gB-L'}                         | ${'base64url'}
        ${'data'}                             | ${data}                        | ${undefined}               | ${'hex'}                               | ${hex(data)}                          | ${'hex'}
        ${'compressed text'}                  | ${gz(utf8)}                    | ${'utf8, gzip'}            | ${'base64'}                            | ${base64(gz(utf8))}                   | ${'utf8, gzip, base64'}
        ${'replace, a string'}                | ${text}                        | ${'utf16le'}               | ${'utf8'}                              | ${utf8}                               | ${'utf8'}
        ${'replace, UTF-16 bytes'}            | ${leBom}                       | ${'utf16le'}               | ${'utf8'}                              | ${utf8}                               | ${'utf8'}
        ${'replace, UTF-16 bytes'}            | ${leCjk}                       | ${'utf16le'}               | ${'utf8'}                              | ${ascii('一月')}                      | ${'utf8'}
        ${'replace, UTF-16 said to be UTF-8'} | ${le}                          | ${'utf8'}                  | ${'utf-8'}                             | ${utf8}                               | ${'utf-8'}
        ${'replace, the same encoding'}       | ${le}                          | ${'utf16le'}               | ${'utf-16le'}                          | ${le}                                 | ${'utf-16le'}
        ${'replace, base64 in UTF-16'}        | ${asUtf16(base64(data), true)} | ${'gzip, base64, utf16le'} | ${'utf8'}                              | ${ascii(base64(data))}                | ${'gzip, base64, utf8'}
        ${'only the last text encoding'}      | ${text}                        | ${undefined}               | ${'utf16le, utf8, hex, utf8, utf16be'} | ${encodeString(hex(utf8), 'utf16be')} | ${'utf8, hex, utf16be'}
    `(
        '$comment, stored: $stored, passed: $encoding',
        async ({ content, stored, encoding, expected, expectedEncoding }) => {
            const file = resource(content, stored);
            const encoded = await file.encode(encoding);
            expectContent(encoded, expected);
            expect(encoded.encoding).toBe(expectedEncoding);
            expect(encoded.url).toBe(url);
            expect(encoded.baseFilename).toBe('original.txt');
            // The original isn't changed.
            expect(file.content).toBe(content);
            expect(file.encoding).toBe(stored);
        },
    );

    test.each`
        content     | stored       | encoding        | expected    | expectedEncoding
        ${text}     | ${undefined} | ${'gzip'}       | ${utf8}     | ${'utf8, gzip'}
        ${text}     | ${'utf16le'} | ${'gzip'}       | ${leBom}    | ${'utf16le, gzip'}
        ${leBom}    | ${'utf16le'} | ${'utf8, gzip'} | ${utf8}     | ${'utf8, gzip'}
        ${utf8}     | ${undefined} | ${'utf8, gzip'} | ${utf8}     | ${'utf8, gzip'}
        ${data}     | ${undefined} | ${'gzip'}       | ${data}     | ${'gzip'}
        ${gz(data)} | ${undefined} | ${'gzip'}       | ${gz(data)} | ${'gzip'}
    `(
        'compress, stored: $stored, passed: $encoding',
        async ({ content, stored, encoding, expected, expectedEncoding }) => {
            const encoded = await resource(content, stored).encode(encoding);
            expect([...gunzipSync(encoded.content)]).toEqual([...expected]);
            expect(encoded.encoding).toBe(expectedEncoding);
        },
    );

    test('without an encoding, bytes are returned as they are', async () => {
        for (const encoding of [undefined, 'utf16le', 'utf8, gzip'] as const) {
            const file = resource(data, encoding);
            expect(await file.encode()).toBe(file);
        }
    });

    test.each`
        encoding
        ${undefined}
        ${'utf16le'}
        ${'gzip'}
        ${'utf8, gzip, base64'}
        ${'utf16be, base64url, gzip, hex'}
        ${'base64, base64, utf16le'}
        ${'utf16le, utf8, gzip, base64, utf8, utf16le'}
    `('decode gives back the text that was encoded: $encoding', async ({ encoding }) => {
        const encoded = await resource(text).encode(encoding);
        expect((await encoded.decode()).content).toBe(text);
    });

    test.each`
        encoding
        ${'gzip'}
        ${'gzip, gzip'}
        ${'hex, gzip, base64'}
    `('decode gives back the data that was encoded: $encoding', async ({ encoding }) => {
        for (const content of [data, gz(data)]) {
            const encoded = await resource(content).encode(encoding);
            expectContent(await encoded.decode(), content);
        }
    });
});

describe('encodings', () => {
    test.each`
        encoding                 | name
        ${'utf-32le'}            | ${'utf-32le'}
        ${'utf8, zip'}           | ${'zip'}
        ${'utf8, gzip,, base64'} | ${''}
        ${'toString'}            | ${'toString'}
    `('an encoding that is not known is an error: $encoding', async ({ encoding, name }) => {
        const error = `Unsupported encoding: ${name}`;
        await expect(resource(text).decode(encoding)).rejects.toThrow(error);
        await expect(resource(text).encode(encoding)).rejects.toThrow(error);
        await expect(resource(text, encoding).decode()).rejects.toThrow(error);
        await expect(resource(text, encoding).encode()).rejects.toThrow(error);
    });

    test('the type of a chain checks the first two names', () => {
        const chains: EncodingChain[] = ['gzip', 'utf8,gzip', 'utf8, gzip, base64', 'utf8, gzip, base64, anything'];
        // @ts-expect-error The name isn't known.
        chains.push('zip');
        // @ts-expect-error The second name isn't known.
        chains.push('utf8, zip');
        expect(chains).toHaveLength(6);
    });
});

function resource(content: FileResourceContent, encoding?: EncodingChain): DecodableTextFileResource {
    return fromFileResource({ url, content, encoding, baseFilename: 'original.txt' });
}

function expectContent(file: DecodableTextFileResource, expected: FileResourceContent) {
    expect(typeof file.content).toBe(typeof expected);
    expect([...file.content]).toEqual([...expected]);
}

function gz(content: string | Uint8Array) {
    return new Uint8Array(gzipSync(content));
}

function base64(content: Uint8Array) {
    return Buffer.from(content).toString('base64');
}

function hex(content: Uint8Array) {
    return Buffer.from(content).toString('hex');
}

function ascii(content: string) {
    return encodeString(content);
}

function asUtf16(content: string, bom: boolean) {
    return encodeString(content, 'utf16le', bom);
}
