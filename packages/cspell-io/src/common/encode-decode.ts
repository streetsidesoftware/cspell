/* eslint-disable unicorn/text-encoding-identifier-case */
import { Buffer as NodeBuffer } from 'node:buffer';

import { assert, assertWithError } from '../lib/errors/assert.js';
import type { AnyEncoding, BinaryEncoding, BufferEncoding, TextEncoding } from '../models/BufferEncoding.js';
import type { TArrayBufferView } from '../models/TArrayBufferView.js';
import { toUint8Array } from './arrayBuffers.js';
import { arrayBufferViewToBuffer } from './nodeBuffer.js';

const BOM = 0xfeff;
const BOM_BE = 0xfeff;
const BOM_LE = 0xfffe;

const isLittleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

const decoderUTF8 = new TextDecoder('utf8');
const decoderUTF16LE = new TextDecoder('utf-16le');
const decoderUTF16BE = new TextDecoder('utf-16be');

const encoderUTF8 = new TextEncoder();
// const encoderUTF16LE = new TextEncoder('utf-16le');

export type TypedArrayView = TArrayBufferView<ArrayBuffer>;

export function decodeUtf16LE(data: TypedArrayView): string {
    const buf = toUint8Array(data);
    const bom = (buf[0] << 8) | buf[1];
    return decoderUTF16LE.decode(bom === BOM_LE ? buf.subarray(2) : buf);
}

export function decodeUtf16BE(data: TypedArrayView): string {
    const buf = toUint8Array(data);
    const bom = (buf[0] << 8) | buf[1];
    return decoderUTF16BE.decode(bom === BOM_BE ? buf.subarray(2) : buf);
}

/**
 * Decode bytes into text.
 *
 * A byte order mark is part of the data and tells its encoding, so it is used instead of `encoding`.
 *
 * @param data - the bytes to decode, not compressed.
 * @param encoding - the encoding, if it is known. Without it, UTF-16 is detected, otherwise UTF-8 is used.
 */
export function decodeToString(data: TypedArrayView, encoding?: TextEncoding): string {
    assert(!isGZipped(data), 'Compressed content must be decompressed before its text is read.');
    const buf = toUint8Array(data);
    return decodeText(buf, detectTextEncoding(buf) ?? encoding ?? guessEncoding(buf));
}

/**
 * Decode bytes into text, always with `encoding`.
 *
 * A byte order mark of that encoding isn't part of the text.
 */
export function decodeText(buf: Uint8Array<ArrayBuffer>, encoding: TextEncoding): string {
    switch (encoding) {
        case 'utf-16be':
        case 'utf16be': {
            return decodeUtf16BE(buf);
        }
        case 'utf-16le':
        case 'utf16le': {
            return decodeUtf16LE(buf);
        }
    }

    assertWithError(isEncodingEqual(encoding, 'utf8'), UnsupportedEncodingError, encoding);

    return decoderUTF8.decode(buf);
}

/**
 * Get the encoding of text from its byte order mark, or else guess it from null bytes.
 *
 * @returns UTF-8 when neither says that it is UTF-16.
 */
export function determineTextEncoding(buf: Uint8Array<ArrayBuffer>): TextEncoding {
    return detectTextEncoding(buf) ?? guessEncoding(buf);
}

/** Most UTF-16 text starts with a character that has a zero byte, such as `68 00` for `h`. */
function guessEncoding(buf: Uint8Array): TextEncoding {
    if (buf[0] === 0 && buf[1]) return 'utf16be';
    if (buf[0] && buf[1] === 0) return 'utf16le';
    return 'utf8';
}

export function decode(data: TArrayBufferView, encoding?: BufferEncoding): string {
    if (isBinaryEncoding(encoding)) return arrayBufferViewToBuffer(data).toString(encoding);

    const result = decodeToString(data, encoding);
    // console.log('decode %o', { data, encoding, result });
    return result;
}

const textEncodings: Record<TextEncoding, true> = {
    'utf-16be': true,
    'utf-16le': true,
    'utf-8': true,
    utf16be: true,
    utf16le: true,
    utf8: true,
};

export function isTextEncoding(encoding: string | undefined): encoding is TextEncoding {
    return encoding !== undefined && Object.hasOwn(textEncodings, encoding);
}

/**
 * Check if an encoding is for bytes, not for text.
 */
export function isBinaryEncoding(encoding: string | undefined): encoding is BinaryEncoding {
    return encoding === 'base64' || encoding === 'base64url' || encoding === 'hex';
}

/** Check if two names are for the same encoding, such as `utf8` and `utf-8`. */
export function isEncodingEqual(a: AnyEncoding, b: AnyEncoding): boolean {
    return a.replace('-', '') === b.replace('-', '');
}

export function encodeString(str: string, encoding?: BufferEncoding, bom?: boolean): Uint8Array<ArrayBuffer> {
    switch (encoding) {
        case undefined:
        case 'utf-8':
        case 'utf8': {
            return encoderUTF8.encode(str);
        }
        case 'utf-16be':
        case 'utf16be': {
            return encodeUtf16BE(str, bom);
        }
        case 'utf-16le':
        case 'utf16le': {
            return encodeUtf16LE(str, bom);
        }
        case 'hex': {
            // `Buffer` stops at the first character that isn't hex, such as a line break.
            return NodeBuffer.from(str.replaceAll(/\s+/g, ''), encoding);
        }
    }
    // Base64 uses `Buffer` because it is fast and accepts malformed input.
    return NodeBuffer.from(str, encoding);
}

export function encodeUtf16LE(str: string, bom = true): Uint8Array<ArrayBuffer> {
    return encodeUtf16(str, bom, true);
}

export function encodeUtf16BE(str: string, bom = true): Uint8Array<ArrayBuffer> {
    return encodeUtf16(str, bom, false);
}

function encodeUtf16(str: string, bom: boolean, littleEndian: boolean): Uint8Array<ArrayBuffer> {
    // Check the global `Buffer`: a browser doesn't have it.
    return typeof Buffer === 'undefined'
        ? encodeUtf16WithTypedArray(str, bom, littleEndian)
        : encodeUtf16WithBuffer(str, bom, littleEndian);
}

function encodeUtf16WithBuffer(str: string, bom: boolean, littleEndian: boolean): Uint8Array<ArrayBuffer> {
    const offset = bom ? 2 : 0;
    // Every byte is written below, so there is no need to clear the memory first.
    const buf = Buffer.allocUnsafe(str.length * 2 + offset);
    if (bom) buf.writeUInt16LE(BOM);
    buf.write(str, offset, 'utf16le');
    return littleEndian ? buf : buf.swap16();
}

function encodeUtf16WithTypedArray(str: string, bom: boolean, littleEndian: boolean): Uint8Array<ArrayBuffer> {
    const offset = bom ? 1 : 0;
    const buffer = new ArrayBuffer((str.length + offset) * 2);

    // Both loops copy each UTF-16 code unit, so a lone surrogate is kept as it is.
    /* eslint-disable unicorn/prefer-code-point */
    if (littleEndian === isLittleEndian) {
        const units = new Uint16Array(buffer);
        if (bom) units[0] = BOM;
        for (let i = 0; i < str.length; ++i) {
            units[i + offset] = str.charCodeAt(i);
        }
        return new Uint8Array(buffer);
    }

    // A `DataView` is slower, but it can write the byte order the machine doesn't use.
    const view = new DataView(buffer);
    if (bom) view.setUint16(0, BOM, littleEndian);
    for (let i = 0; i < str.length; ++i) {
        view.setUint16((i + offset) * 2, str.charCodeAt(i), littleEndian);
    }
    /* eslint-enable unicorn/prefer-code-point */
    return new Uint8Array(buffer);
}

/** Detect the encoding of text by its byte order mark. */
export function detectTextEncoding(data: TArrayBufferView): TextEncoding | undefined {
    const buf = toUint8Array(data);
    if (buf.length < 2) return undefined;
    switch ((buf[0] << 8) | buf[1]) {
        case BOM_BE: {
            return 'utf16be';
        }
        case BOM_LE: {
            return 'utf16le';
        }
    }
    return buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf ? 'utf8' : undefined;
}

export class UnsupportedEncodingError extends Error {
    constructor(encoding: string) {
        super(`Unsupported encoding: ${encoding}`);
    }
}

export function isGZipped(data: TypedArrayView | string): data is TypedArrayView {
    if (typeof data === 'string') return false;
    const buf = toUint8Array(data);
    return buf[0] === 0x1f && buf[1] === 0x8b;
}
