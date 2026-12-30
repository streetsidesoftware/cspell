/* eslint-disable unicorn/text-encoding-identifier-case */
import { Buffer } from 'node:buffer';

import { afterEach, describe, expect, test, vi } from 'vitest';

import {
    decode,
    decodeToString,
    detectTextEncoding,
    determineTextEncoding,
    encodeString,
    isBinaryEncoding,
    isEncodingEqual,
    isTextEncoding,
} from './encode-decode.js';

const samples = ['This is a bit of text'];

const sampleText = 'a Ā 𐀀 文 🦄';
const sampleText2 = [...sampleText].reverse().join('');
const encoderUTF8 = new TextEncoder();

describe('encode-decode', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test.each`
        text          | encoding     | expected
        ${'hello'}    | ${'utf8'}    | ${aBytes('hello')}
        ${samples[0]} | ${'utf8'}    | ${aBytes(samples[0])}
        ${samples[0]} | ${'utf16le'} | ${Buffer.from(samples[0], 'utf16le')}
    `('encodeString $encoding $text', ({ text, encoding, expected }) => {
        expect(encodeString(text, encoding, false)).toEqual(expected);
    });

    test.each`
        text         | encoding      | bom          | expected
        ${''}        | ${'utf16le'}  | ${undefined} | ${[0xff, 0xfe]}
        ${''}        | ${'utf16be'}  | ${undefined} | ${[0xfe, 0xff]}
        ${''}        | ${'utf16le'}  | ${false}     | ${[]}
        ${'a文'}     | ${'utf-16le'} | ${true}      | ${[0xff, 0xfe, 0x61, 0, 0x87, 0x65]}
        ${'a文'}     | ${'utf-16be'} | ${true}      | ${[0xfe, 0xff, 0, 0x61, 0x65, 0x87]}
        ${'🦄'}      | ${'utf16le'}  | ${false}     | ${[0x3e, 0xd8, 0x84, 0xdd]}
        ${'🦄'}      | ${'utf16be'}  | ${false}     | ${[0xd8, 0x3e, 0xdd, 0x84]}
        ${'\uD83Ea'} | ${'utf16le'}  | ${false}     | ${[0x3e, 0xd8, 0x61, 0]}
        ${'\uD83Ea'} | ${'utf16be'}  | ${false}     | ${[0xd8, 0x3e, 0, 0x61]}
        ${'\uFEFFa'} | ${'utf16be'}  | ${true}      | ${[0xfe, 0xff, 0xfe, 0xff, 0, 0x61]}
    `('encodeString bytes $encoding $bom $text', ({ text, encoding, bom, expected }) => {
        expect([...encodeString(text, encoding, bom)]).toEqual(expected);
        vi.stubGlobal('Buffer', undefined);
        expect([...encodeString(text, encoding, bom)]).toEqual(expected);
    });

    test.each`
        text      | encoding
        ${'6869'} | ${'hex'}
        ${'aGk='} | ${'base64'}
    `('encodeString $encoding without a global Buffer', ({ text, encoding }) => {
        vi.stubGlobal('Buffer', undefined);
        expect([...encodeString(text, encoding)]).toEqual([0x68, 0x69]);
    });

    test.each`
        encoding      | bytes
        ${'utf16le'}  | ${[0x61, 0, 0x87, 0x65]}
        ${'utf-16be'} | ${[0, 0x61, 0x65, 0x87]}
    `('decode a view into a larger buffer $encoding', ({ encoding, bytes }) => {
        const data = new Uint8Array([1, ...bytes, 2]);
        expect(decode(new DataView(data.buffer, 1, bytes.length), encoding)).toBe('a文');
    });

    test.each`
        text          | encoding      | bom
        ${'hello'}    | ${'utf8'}     | ${undefined}
        ${samples[0]} | ${'utf8'}     | ${undefined}
        ${samples[0]} | ${'utf16le'}  | ${undefined}
        ${samples[0]} | ${'utf-16be'} | ${undefined}
        ${samples[0]} | ${'utf8'}     | ${false}
        ${samples[0]} | ${'utf16le'}  | ${false}
        ${samples[0]} | ${'utf-16be'} | ${false}
        ${samples[0]} | ${'utf8'}     | ${true}
        ${samples[0]} | ${'utf16le'}  | ${true}
        ${samples[0]} | ${'utf-16be'} | ${true}
        ${'hello'}    | ${undefined}  | ${undefined}
        ${'h'}        | ${undefined}  | ${undefined}
        ${''}         | ${undefined}  | ${undefined}
        ${sampleText} | ${undefined}  | ${undefined}
    `('encode/decode $encoding $bom $text', ({ text, encoding }) => {
        const encoded = encodeString(text, encoding);
        expect(decode(encoded, encoding)).toBe(text);
        expect(decode(encoded)).toBe(text);
    });

    test.each`
        data          | encoding       | expected
        ${sampleText} | ${undefined}   | ${sampleText}
        ${sampleText} | ${'hex'}       | ${'6120c48020f090808020e6968720f09fa684'}
        ${sampleText} | ${'base64'}    | ${'YSDEgCDwkICAIOaWhyDwn6aE' /* cspell:cspell:disable-line */}
        ${sampleText} | ${'base64url'} | ${'YSDEgCDwkICAIOaWhyDwn6aE' /* cspell:cspell:disable-line */}
    `('decode $data $encoding', ({ data, encoding, expected }) => {
        const result = decode(aBytes(data), encoding);
        expect(result).toEqual(expected);
    });

    test.each`
        text           | encoding      | textEncoding  | bom
        ${'hello'}     | ${'utf8'}     | ${undefined}  | ${true}
        ${'hello'}     | ${'utf8'}     | ${'utf-8'}    | ${true}
        ${sampleText}  | ${'utf-16be'} | ${undefined}  | ${true}
        ${sampleText}  | ${'utf16be'}  | ${undefined}  | ${true}
        ${sampleText}  | ${'utf16le'}  | ${undefined}  | ${true}
        ${'hello'}     | ${'utf-16le'} | ${undefined}  | ${false}
        ${'hello'}     | ${'utf-16be'} | ${undefined}  | ${false}
        ${'hello'}     | ${'utf-16le'} | ${'utf8'}     | ${true}
        ${sampleText2} | ${'utf-16le'} | ${'utf8'}     | ${true}
        ${sampleText2} | ${'utf-16le'} | ${'utf-16le'} | ${false}
        ${sampleText2} | ${'utf-16be'} | ${'utf-16be'} | ${false}
        ${'一月'}      | ${'utf-16le'} | ${'utf-16le'} | ${false}
        ${'一月'}      | ${'utf-16be'} | ${'utf-16be'} | ${false}
    `(
        'decodeToString mismatch $text $encoding -> $textEncoding with BOM $bom',
        ({ text, encoding, textEncoding, bom }) => {
            const buf = encodeString(text, encoding, bom);
            const result = decodeToString(buf, textEncoding);
            expect(result).toEqual(text);
        },
    );

    test.each`
        text       | encoding  | textEncoding  | bom
        ${'hello'} | ${'utf8'} | ${'utf-32le'} | ${true}
    `(
        'decodeToString error $text $encoding -> $textEncoding with BOM $bom',
        ({ text, encoding, textEncoding, bom }) => {
            const buf = encodeString(text, encoding, bom);
            expect(() => decodeToString(buf, textEncoding)).toThrowError('Unsupported encoding: utf-32le');
        },
    );

    test.each`
        a             | b              | expected
        ${'utf8'}     | ${'utf8'}      | ${true}
        ${'utf8'}     | ${'utf-8'}     | ${true}
        ${'utf-16le'} | ${'utf16le'}   | ${true}
        ${'utf16le'}  | ${'utf16be'}   | ${false}
        ${'gzip'}     | ${'gzip'}      | ${true}
        ${'gzip'}     | ${'utf8'}      | ${false}
        ${'base64'}   | ${'base64url'} | ${false}
    `('isEncodingEqual $a $b', ({ a, b, expected }) => {
        expect(isEncodingEqual(a, b)).toBe(expected);
    });

    test.each`
        comment                | bytes                 | detected     | determined
        ${'UTF-8 with a BOM'}  | ${[0xef, 0xbb, 0xbf]} | ${'utf8'}    | ${'utf8'}
        ${'UTF-16 with a BOM'} | ${[0xff, 0xfe, 0x61]} | ${'utf16le'} | ${'utf16le'}
        ${'UTF-16 with a BOM'} | ${[0xfe, 0xff, 0x00]} | ${'utf16be'} | ${'utf16be'}
        ${'null bytes'}        | ${[0x61, 0x00]}       | ${undefined} | ${'utf16le'}
        ${'null bytes'}        | ${[0x00, 0x61]}       | ${undefined} | ${'utf16be'}
        ${'plain text'}        | ${[0x61, 0x62]}       | ${undefined} | ${'utf8'}
        ${'no data'}           | ${[]}                 | ${undefined} | ${'utf8'}
    `('detectTextEncoding and determineTextEncoding, $comment', ({ bytes, detected, determined }) => {
        const buf = new Uint8Array(bytes);
        expect(detectTextEncoding(buf)).toBe(detected);
        expect(determineTextEncoding(buf)).toBe(determined);
    });

    test.each`
        encoding      | isText   | isBinary
        ${'utf8'}     | ${true}  | ${false}
        ${'utf-16be'} | ${true}  | ${false}
        ${'base64'}   | ${false} | ${true}
        ${'hex'}      | ${false} | ${true}
        ${'gzip'}     | ${false} | ${false}
        ${'zip'}      | ${false} | ${false}
        ${'toString'} | ${false} | ${false}
        ${''}         | ${false} | ${false}
        ${undefined}  | ${false} | ${false}
    `('isTextEncoding and isBinaryEncoding $encoding', ({ encoding, isText, isBinary }) => {
        expect(isTextEncoding(encoding)).toBe(isText);
        expect(isBinaryEncoding(encoding)).toBe(isBinary);
    });
});

function aBytes(data: string | ArrayBufferView<ArrayBuffer>, encoding?: BufferEncoding): Uint8Array<ArrayBuffer>;
function aBytes(data: string | ArrayBufferView, encoding?: BufferEncoding): Uint8Array;

function aBytes(data: string | ArrayBufferView, encoding?: BufferEncoding): Uint8Array {
    if (typeof data === 'string') {
        if (!encoding || encoding === 'utf8' || encoding === 'utf-8') {
            return encoderUTF8.encode(data);
        }
        const view = Buffer.from(data, encoding);
        return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    }
    return data instanceof Uint8Array ? data : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}
