/* eslint-disable unicorn/text-encoding-identifier-case */
import { gunzipSync, gzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import type { EncodingChain } from '../models/BufferEncoding.js';
import type { FileResourceContent } from '../models/FileResource.js';
import { encodeString } from './encode-decode.js';
import { appendEncodingToContent, decodeChain } from './encodingChain.js';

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

describe('decodeChain', () => {
    test.each`
        comment                         | content                         | chain                         | expected
        ${'compressed text, as base64'} | ${base64(gz(utf8))}             | ${'utf8, gzip, base64'}       | ${text}
        ${'spaces are optional'}        | ${base64(gz(utf8))}             | ${'utf8,gzip,base64'}         | ${text}
        ${'compressed text, as base64'} | ${base64(gz(utf8))}             | ${'gzip, base64'}             | ${utf8}
        ${'compressed text, as base64'} | ${base64(gz(utf8))}             | ${'base64'}                   | ${gz(utf8)}
        ${'compressed base64'}          | ${gz(base64(data))}             | ${'base64'}                   | ${data}
        ${'compressed data'}            | ${gz(data)}                     | ${undefined}                  | ${data}
        ${'data'}                       | ${data}                         | ${undefined}                  | ${data}
        ${'base64'}                     | ${base64(data)}                 | ${'base64'}                   | ${data}
        ${'base64url'}                  | ${'-_8'}                        | ${'base64url'}                | ${new Uint8Array([0xfb, 0xff])}
        ${'hex'}                        | ${hex(data)}                    | ${'hex'}                      | ${data}
        ${'the bytes of base64'}        | ${ascii(base64(data))}          | ${'base64'}                   | ${data}
        ${'base64 in UTF-16'}           | ${asUtf16(base64(utf8), false)} | ${'base64, utf16le'}          | ${utf8}
        ${'base64 in UTF-16, BOM'}      | ${asUtf16(base64(utf8), true)}  | ${'base64'}                   | ${utf8}
        ${'base64 in UTF-16, no BOM'}   | ${asUtf16(base64(utf8), false)} | ${'base64'}                   | ${utf8}
        ${'more than three encodings'}  | ${ascii(base64(gz(utf8)))}      | ${'utf8, gzip, base64, utf8'} | ${text}
    `('$comment: $chain', async ({ content, chain, expected }) => {
        expectContent(await decodeChain(content, chain), expected);
    });

    test.each`
        comment                     | content          | chain             | expected
        ${'no text encoding'}       | ${leBom}         | ${undefined}      | ${leBom}
        ${'no text encoding'}       | ${base64(leBom)} | ${'base64'}       | ${leBom}
        ${'the BOM is not text'}    | ${utf8Bom}       | ${'utf8'}         | ${text}
        ${'the BOM is not text'}    | ${leBom}         | ${'utf16le'}      | ${text}
        ${'the BOM is not text'}    | ${beBom}         | ${'utf-16be'}     | ${text}
        ${'no BOM'}                 | ${be}            | ${'utf16be'}      | ${text}
        ${'null bytes'}             | ${leCjk}         | ${'utf16le'}      | ${'一月'}
        ${'UTF-16 is not detected'} | ${leBom}         | ${'utf8'}         | ${asUtf8(leBom)}
        ${'UTF-16 is not detected'} | ${le}            | ${'utf-8'}        | ${asUtf8(le)}
        ${'UTF-16 is not detected'} | ${base64(leBom)} | ${'utf8, base64'} | ${asUtf8(leBom)}
        ${'a string is preserved'}  | ${text}          | ${'utf16le'}      | ${text}
    `('text, $comment: $chain', async ({ content, chain, expected }) => {
        expectContent(await decodeChain(content, chain), expected);
    });

    test.each`
        comment                     | content         | chain
        ${'text, as bytes'}         | ${utf8}         | ${'utf8, gzip'}
        ${'a string'}               | ${text}         | ${'utf8, gzip'}
        ${'data'}                   | ${data}         | ${'gzip'}
        ${'no data'}                | ${ascii('')}    | ${'gzip'}
        ${'only one layer of gzip'} | ${gz(data)}     | ${'gzip, gzip'}
        ${'text in base64'}         | ${base64(utf8)} | ${'gzip, base64'}
    `('gzip in the chain is an error when the content is not gzip: $comment', async ({ content, chain }) => {
        await expect(decodeChain(content, chain)).rejects.toThrow('The content is not gzip.');
    });

    test('one layer of gzip is implicit at the end', async () => {
        const three = gz(gz(gz(data)));
        expectContent(await decodeChain(three, undefined), gz(gz(data)));
        // A `gzip` in the chain is the same layer as the implicit one.
        expectContent(await decodeChain(three, 'gzip'), gz(gz(data)));
        expectContent(await decodeChain(three, 'gzip, gzip'), gz(data));
    });

    test('gzip and UTF-16 are not detected between two encodings', async () => {
        expect(await decodeChain(base64(gz(utf8)), 'utf8, base64')).toBe(asUtf8(gz(utf8)));

        const hexInUtf16 = asUtf16(hex(utf8), true);
        expectContent(await decodeChain(hexInUtf16, 'hex'), utf8);
        expectContent(await decodeChain(gz(hexInUtf16), 'hex'), utf8);
        expectContent(await decodeChain(gz(hexInUtf16), 'hex, gzip'), encodeString(asUtf8(hexInUtf16), 'hex'));
    });

    test('damaged compressed content is an error', async () => {
        await expect(decodeChain(gz(utf8).subarray(0, 12), undefined)).rejects.toThrow();
    });
});

describe('appendEncodingToContent', () => {
    test.each`
        comment                             | content                        | encoding                   | append                                 | expected                              | expectedEncoding
        ${'a string'}                       | ${text}                        | ${undefined}               | ${undefined}                           | ${utf8}                               | ${'utf8'}
        ${'a string'}                       | ${text}                        | ${'utf16le'}               | ${undefined}                           | ${leBom}                              | ${'utf16le'}
        ${'a base64 string'}                | ${base64(gz(utf8))}            | ${'gzip, base64'}          | ${undefined}                           | ${ascii(base64(gz(utf8)))}            | ${'gzip, base64, utf8'}
        ${'a string'}                       | ${text}                        | ${undefined}               | ${'utf16le'}                           | ${leBom}                              | ${'utf16le'}
        ${'a string'}                       | ${text}                        | ${undefined}               | ${'utf16be'}                           | ${beBom}                              | ${'utf16be'}
        ${'a string'}                       | ${text}                        | ${undefined}               | ${'base64'}                            | ${base64(utf8)}                       | ${'utf8, base64'}
        ${'a string'}                       | ${text}                        | ${'utf16le'}               | ${'hex'}                               | ${hex(leBom)}                         | ${'utf16le, hex'}
        ${'a string'}                       | ${text}                        | ${undefined}               | ${'base64, hex'}                       | ${hex(ascii(base64(utf8)))}           | ${'utf8, base64, utf8, hex'}
        ${'bytes, only labeled'}            | ${le}                          | ${undefined}               | ${'utf16le'}                           | ${le}                                 | ${'utf16le'}
        ${'bytes, only labeled'}            | ${data}                        | ${'gzip'}                  | ${'utf8'}                              | ${data}                               | ${'gzip, utf8'}
        ${'bytes, labeled, then converted'} | ${utf8}                        | ${undefined}               | ${'utf8, utf16le'}                     | ${leBom}                              | ${'utf16le'}
        ${'data'}                           | ${data}                        | ${undefined}               | ${'base64url'}                         | ${'AAH_gB-L'}                         | ${'base64url'}
        ${'data'}                           | ${data}                        | ${undefined}               | ${'hex'}                               | ${hex(data)}                          | ${'hex'}
        ${'compressed text'}                | ${gz(utf8)}                    | ${'utf8, gzip'}            | ${'base64'}                            | ${base64(gz(utf8))}                   | ${'utf8, gzip, base64'}
        ${'replace, a string'}              | ${text}                        | ${'utf16le'}               | ${'utf8'}                              | ${utf8}                               | ${'utf8'}
        ${'replace, UTF-16 bytes'}          | ${leBom}                       | ${'utf16le'}               | ${'utf8'}                              | ${utf8}                               | ${'utf8'}
        ${'replace, UTF-16 bytes'}          | ${leCjk}                       | ${'utf16le'}               | ${'utf8'}                              | ${ascii('一月')}                      | ${'utf8'}
        ${'replace, not checked'}           | ${le}                          | ${'utf8'}                  | ${'utf-8'}                             | ${le}                                 | ${'utf-8'}
        ${'replace, the same encoding'}     | ${le}                          | ${'utf16le'}               | ${'utf-16le'}                          | ${le}                                 | ${'utf-16le'}
        ${'replace, base64 in UTF-16'}      | ${asUtf16(base64(data), true)} | ${'gzip, base64, utf16le'} | ${'utf8'}                              | ${ascii(base64(data))}                | ${'gzip, base64, utf8'}
        ${'only the last text encoding'}    | ${text}                        | ${undefined}               | ${'utf16le, utf8, hex, utf8, utf16be'} | ${encodeString(hex(utf8), 'utf16be')} | ${'utf8, hex, utf16be'}
    `(
        '$comment, encoding: $encoding, append: $append',
        async ({ content, encoding, append, expected, expectedEncoding }) => {
            const encoded = await appendEncodingToContent(content, encoding, append);
            expectContent(encoded.content, expected);
            expect(encoded.encodingChain).toBe(expectedEncoding);
        },
    );

    test.each`
        content     | encoding     | append          | expected    | expectedEncoding
        ${text}     | ${undefined} | ${'gzip'}       | ${utf8}     | ${'utf8, gzip'}
        ${text}     | ${'utf16le'} | ${'gzip'}       | ${leBom}    | ${'utf16le, gzip'}
        ${leBom}    | ${'utf16le'} | ${'utf8, gzip'} | ${utf8}     | ${'utf8, gzip'}
        ${utf8}     | ${undefined} | ${'utf8, gzip'} | ${utf8}     | ${'utf8, gzip'}
        ${data}     | ${undefined} | ${'gzip'}       | ${data}     | ${'gzip'}
        ${gz(data)} | ${undefined} | ${'gzip'}       | ${gz(data)} | ${'gzip'}
    `(
        'compress, encoding: $encoding, append: $append',
        async ({ content, encoding, append, expected, expectedEncoding }) => {
            const encoded = await appendEncodingToContent(content, encoding, append);
            expect([...gunzipSync(encoded.content)]).toEqual([...expected]);
            expect(encoded.encodingChain).toBe(expectedEncoding);
        },
    );

    test('without `append`, bytes are returned as they are', async () => {
        for (const encoding of [undefined, 'utf16le', 'utf8, gzip'] as const) {
            const encoded = await appendEncodingToContent(data, encoding, undefined);
            expect(encoded.content).toBe(data);
            expect(encoded.encodingChain).toBe(encoding);
        }
    });

    test.each`
        append
        ${undefined}
        ${'utf16le'}
        ${'gzip'}
        ${'utf8, gzip, base64'}
        ${'utf16be, base64url, gzip, hex'}
        ${'base64, base64, utf16le'}
        ${'utf16le, utf8, gzip, base64, utf8, utf16le'}
    `('decode gives back the text that was encoded: $append', async ({ append }) => {
        const encoded = await appendEncodingToContent(text, undefined, append);
        expect(await decodeChain(encoded.content, encoded.encodingChain)).toBe(text);
    });

    test.each`
        append
        ${'gzip'}
        ${'gzip, gzip'}
        ${'hex, gzip, base64'}
    `('decode gives back the data that was encoded: $append', async ({ append }) => {
        for (const content of [data, gz(data)]) {
            const encoded = await appendEncodingToContent(content, undefined, append);
            expectContent(await decodeChain(encoded.content, encoded.encodingChain), content);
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
        await expect(decodeChain(text, encoding)).rejects.toThrow(error);
        await expect(appendEncodingToContent(text, undefined, encoding)).rejects.toThrow(error);
        await expect(appendEncodingToContent(text, encoding, undefined)).rejects.toThrow(error);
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

function expectContent(actual: FileResourceContent, expected: FileResourceContent) {
    expect(typeof actual).toBe(typeof expected);
    expect([...actual]).toEqual([...expected]);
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

function asUtf8(content: Uint8Array) {
    return new TextDecoder().decode(content);
}

function asUtf16(content: string, bom: boolean) {
    return encodeString(content, 'utf16le', bom);
}
