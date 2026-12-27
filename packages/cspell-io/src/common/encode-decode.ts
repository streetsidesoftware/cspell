/* eslint-disable unicorn/text-encoding-identifier-case */
import { Buffer as NodeBuffer } from 'node:buffer';

import { assert } from '../errors/assert.js';
import type { TArrayBufferView } from '../types.js';
import { toUint8Array } from './arrayBuffers.js';
import type { BufferEncodingExt, TextEncodingExt } from './BufferEncoding.js';
import { arrayBufferViewToBuffer } from './nodeBuffer.js';

const BOM = 0xfeff;
const BOM_BE = 0xfeff;
const BOM_LE = 0xfffe;

const isLittleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

const decoderUTF8 = new TextDecoder('utf8');
const decoderUTF16LE = new TextDecoder('utf-16le');
const decoderUTF16BE = new TextDecoder('utf-16be');

const strictDecoderUTF8 = new TextDecoder('utf8', { fatal: true });
const strictDecoderUTF16LE = new TextDecoder('utf-16le', { fatal: true });
const strictDecoderUTF16BE = new TextDecoder('utf-16be', { fatal: true });

/** These throw if the bytes aren't valid. */
const strictDecoders: Record<TextEncodingExt, TextDecoder | undefined> = {
    utf8: strictDecoderUTF8,
    'utf-8': strictDecoderUTF8,
    utf16le: strictDecoderUTF16LE,
    'utf-16le': strictDecoderUTF16LE,
    utf16be: strictDecoderUTF16BE,
    'utf-16be': strictDecoderUTF16BE,
};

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
export function decodeToString(data: TypedArrayView, encoding?: TextEncodingExt): string {
    assert(!isGZipped(data), 'Compressed content must be decompressed before its text is read.');
    const buf = toUint8Array(data);
    const textEncoding = calcTextEncoding(buf, encoding);

    switch (textEncoding) {
        case 'utf-16be':
        case 'utf16be': {
            return decodeUtf16BE(buf);
        }
        case 'utf-16le':
        case 'utf16le': {
            return decodeUtf16LE(buf);
        }
        case 'utf-8':
        case 'utf8': {
            return decoderUTF8.decode(buf);
        }
    }

    throw new UnsupportedEncodingError(textEncoding);
}

/**
 * Decode bytes into text, like {@link decodeToString}, but only if they are valid in the encoding.
 *
 * @returns the text, or `undefined` if the bytes are compressed or aren't valid in the encoding.
 */
export function decodeValidText(data: TypedArrayView, encoding?: TextEncodingExt): string | undefined {
    if (isGZipped(data)) return undefined;
    const buf = toUint8Array(data);
    const textEncoding = calcTextEncoding(buf, encoding);
    const decoder = strictDecoders[textEncoding];
    if (!decoder) throw new UnsupportedEncodingError(textEncoding);
    try {
        return decoder.decode(buf);
    } catch {
        return undefined;
    }
}

function calcTextEncoding(buf: Uint8Array<ArrayBuffer>, encoding: TextEncodingExt | undefined): TextEncodingExt {
    return calcEncodingFromBom(buf) ?? encoding ?? guessEncoding(buf);
}

/** Most UTF-16 text starts with a character that has a zero byte, such as `68 00` for `h`. */
function guessEncoding(buf: Uint8Array): 'utf8' | 'utf16be' | 'utf16le' {
    if (buf[0] === 0 && buf[1]) return 'utf16be';
    if (buf[0] && buf[1] === 0) return 'utf16le';
    return 'utf8';
}

export function decode(data: TArrayBufferView, encoding?: BufferEncodingExt): string {
    if (isBinaryEncoding(encoding)) return arrayBufferViewToBuffer(data).toString(encoding);

    const result = decodeToString(data, encoding);
    // console.log('decode %o', { data, encoding, result });
    return result;
}

/**
 * Check if an encoding is for bytes, not for text.
 */
export function isBinaryEncoding(encoding: BufferEncodingExt | undefined): encoding is 'base64' | 'base64url' | 'hex' {
    return encoding === 'base64' || encoding === 'base64url' || encoding === 'hex';
}

/**
 * Get the bytes to store for the content, in the given encoding.
 *
 * Bytes are returned as they are. A string in `base64`, `base64url`, or `hex` is already encoded, so its characters are
 * stored.
 */
export function encodeContent<T extends ArrayBufferView>(
    content: string | T,
    encoding: BufferEncodingExt | undefined,
): T | Uint8Array<ArrayBuffer> {
    if (typeof content !== 'string') return content;
    return encodeString(content, isBinaryEncoding(encoding) ? undefined : encoding);
}

export function encodeString(str: string, encoding?: BufferEncodingExt, bom?: boolean): Uint8Array<ArrayBuffer> {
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

export function calcEncodingFromBom(data: TArrayBufferView): 'utf8' | 'utf16be' | 'utf16le' | undefined {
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

export function isGZipped(data: TypedArrayView | string): boolean {
    if (typeof data === 'string') return false;
    const buf = toUint8Array(data);
    return buf[0] === 0x1f && buf[1] === 0x8b;
}
