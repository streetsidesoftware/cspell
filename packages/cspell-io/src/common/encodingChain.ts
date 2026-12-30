/* eslint-disable unicorn/text-encoding-identifier-case */
import { assert, assertWithError } from '../errors/assert.js';
import type {
    AnyEncoding,
    BinaryEncoding,
    CompressionEncoding,
    EncodingChain,
    TextEncoding,
} from '../models/BufferEncoding.js';
import type { FileResourceContent } from '../models/FileResource.js';
import {
    decodeText,
    detectTextEncoding,
    encodeString,
    isBinaryEncoding,
    isEncodingEqual,
    isGZipped,
    UnsupportedEncodingError,
} from './encode-decode.js';
import { gunzip, gzip } from './gunzip/index.js';
import { arrayBufferViewToBuffer } from './nodeBuffer.js';

type Bytes = Uint8Array<ArrayBuffer>;
type Container = BinaryEncoding | CompressionEncoding;

const knownEncodings: Record<AnyEncoding, true> = {
    base64: true,
    base64url: true,
    gzip: true,
    hex: true,
    'utf-16be': true,
    'utf-16le': true,
    'utf-8': true,
    utf16be: true,
    utf16le: true,
    utf8: true,
};

/**
 * Decode a whole chain, from its end to its beginning.
 *
 * @returns a string when the chain starts with a text encoding, or when the content is a string that needs no decoding.
 */
export async function decodeChain(
    content: FileResourceContent,
    chain: EncodingChain | undefined,
): Promise<FileResourceContent> {
    const encodings = parseEncodingChain(chain).reverse();
    let result = await decodeImplicit(content, encodings[0]);
    for (const encoding of encodings) {
        result = await decodeOne(result, encoding);
    }
    return result;
}

/**
 * Decode what can be at the end of a chain without being in it.
 *
 * - Gzip.
 * - UTF-16, when the last encoding is `base64`, `base64url`, or `hex`.
 */
async function decodeImplicit(
    content: FileResourceContent,
    lastEncoding: AnyEncoding | undefined,
): Promise<FileResourceContent> {
    if (lastEncoding === 'gzip' || typeof content === 'string') return content;
    const data = isGZipped(content) ? await gunzip(content) : content;
    if (!isBinaryEncoding(lastEncoding)) return data;
    // Only UTF-16 is converted here, because `decodeOne` reads the characters of `base64` or `hex` as UTF-8.
    const textEncoding = detectTextEncoding(data);
    return isEncodingEqual(textEncoding, 'utf8') ? data : decodeText(data, textEncoding);
}

async function decodeOne(content: FileResourceContent, encoding: AnyEncoding): Promise<FileResourceContent> {
    if (encoding === 'gzip') {
        assert(typeof content !== 'string' && isGZipped(content), 'The content is not gzip.');
        return gunzip(content);
    }
    if (isBinaryEncoding(encoding)) {
        return encodeString(typeof content === 'string' ? content : decodeText(content, 'utf8'), encoding);
    }
    return typeof content === 'string' ? content : decodeText(content, encoding);
}

export interface EncodedContent {
    content: FileResourceContent;
    encoding: EncodingChain | undefined;
}

/**
 * Apply the encodings in `encoding` to the content, and add them to the chain it already has.
 *
 * Without `encoding`, only a string is encoded, into bytes.
 */
export async function encodeChain(
    content: FileResourceContent,
    chain: EncodingChain | undefined,
    encoding: EncodingChain | undefined,
): Promise<EncodedContent> {
    let state: EncodeState = { content, chain: parseEncodingChain(chain) };
    const encodings = parseEncodingChain(encoding);
    if (!encodings.length) state = textToBytes(state);
    for (const next of encodings) {
        state = isTextEncoding(next) ? applyTextEncoding(state, next) : await applyContainer(state, next);
    }
    return { content: state.content, encoding: formatEncodingChain(state.chain) };
}

interface EncodeState {
    readonly content: FileResourceContent;
    readonly chain: readonly AnyEncoding[];
}

interface EncodedBytes extends EncodeState {
    readonly content: Bytes;
}

/** Text is only in one text encoding at a time, so `encoding` replaces the one at the end of the chain. */
function applyTextEncoding(state: EncodeState, encoding: TextEncoding): EncodedBytes {
    const current = textEncodingAtEnd(state.chain);
    const rest = current ? state.chain.slice(0, -1) : state.chain;
    return { content: convertText(state.content, current, encoding), chain: [...rest, encoding] };
}

async function applyContainer(state: EncodeState, encoding: Container): Promise<EncodeState> {
    const { content, chain } = textToBytes(state);
    const encoded = encoding === 'gzip' ? await gzip(content) : arrayBufferViewToBuffer(content).toString(encoding);
    return { content: encoded, chain: [...chain, encoding] };
}

function textToBytes(state: EncodeState): EncodedBytes {
    const { content, chain } = state;
    if (typeof content !== 'string') return { content, chain };
    return applyTextEncoding(state, textEncodingAtEnd(chain) ?? 'utf8');
}

/** Bytes are only converted when it is known which text encoding they are in, and it is a different one. */
function convertText(content: FileResourceContent, from: TextEncoding | undefined, to: TextEncoding): Bytes {
    if (typeof content === 'string') return encodeString(content, to);
    return !from || isEncodingEqual(from, to) ? content : encodeString(decodeText(content, from), to);
}

function textEncodingAtEnd(chain: readonly AnyEncoding[]): TextEncoding | undefined {
    const last = chain.at(-1);
    return last && isTextEncoding(last) ? last : undefined;
}

function isTextEncoding(encoding: AnyEncoding): encoding is TextEncoding {
    return encoding !== 'gzip' && !isBinaryEncoding(encoding);
}

function parseEncodingChain(chain: EncodingChain | undefined): AnyEncoding[] {
    if (!chain) return [];
    const names = chain.split(',').map((name) => name.trim());
    return names.map((name) => {
        assertEncoding(name);
        return name;
    });
}

function assertEncoding(name: string): asserts name is AnyEncoding {
    assertWithError(Object.hasOwn(knownEncodings, name), UnsupportedEncodingError, name);
}

function formatEncodingChain(chain: readonly AnyEncoding[]): EncodingChain | undefined {
    return chain.length ? (chain.join(', ') as EncodingChain) : undefined;
}
