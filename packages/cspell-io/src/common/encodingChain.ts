/* eslint-disable unicorn/text-encoding-identifier-case */
import type { BufferEncoding, ChainEncoding, EncodingChain, TextEncoding } from '../models/BufferEncoding.js';
import type { FileResourceContent } from '../models/FileResource.js';
import {
    decodeText,
    detectTextEncoding,
    encodeString,
    isBinaryEncoding,
    isGZipped,
    UnsupportedEncodingError,
} from './encode-decode.js';
import { gunzip, gzip } from './gunzip/index.js';
import { arrayBufferViewToBuffer } from './nodeBuffer.js';

type Bytes = Uint8Array<ArrayBuffer>;
type Container = Exclude<ChainEncoding, TextEncoding>;

const knownEncodings: Record<ChainEncoding, true> = {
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
    lastEncoding: ChainEncoding | undefined,
): Promise<FileResourceContent> {
    if (lastEncoding === 'gzip') return content;
    const data = await decodeOne(content, 'gzip');
    if (typeof data === 'string' || !isBinaryEncoding(lastEncoding)) return data;
    return decodeText(data, detectTextEncoding(data));
}

async function decodeOne(content: FileResourceContent, encoding: ChainEncoding): Promise<FileResourceContent> {
    if (encoding === 'gzip') {
        return typeof content === 'string' || !isGZipped(content) ? content : gunzip(content);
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
    readonly chain: readonly ChainEncoding[];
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
    return !from || isSameEncoding(from, to) ? content : encodeString(decodeText(content, from), to);
}

export function isSameEncoding(a: TextEncoding, b: TextEncoding): boolean {
    return a.replace('-', '') === b.replace('-', '');
}

function textEncodingAtEnd(chain: readonly ChainEncoding[]): TextEncoding | undefined {
    const last = chain.at(-1);
    return last && isTextEncoding(last) ? last : undefined;
}

function isTextEncoding(encoding: ChainEncoding): encoding is TextEncoding {
    return encoding !== 'gzip' && !isBinaryEncoding(encoding);
}

function parseEncodingChain(chain: EncodingChain | undefined): ChainEncoding[] {
    if (!chain) return [];
    const names = chain.split(',').map((name) => name.trim());
    return names.map((name) => {
        assertChainEncoding(name);
        return name;
    });
}

function assertChainEncoding(name: string): asserts name is ChainEncoding {
    if (!Object.hasOwn(knownEncodings, name)) throw new UnsupportedEncodingError(name);
}

function formatEncodingChain(chain: readonly ChainEncoding[]): EncodingChain | undefined {
    return chain.length ? (chain.join(', ') as EncodingChain) : undefined;
}

/**
 * Check that there is at most one encoding, and that it isn't `gzip`.
 *
 * It is for code that doesn't support a chain yet, so that content isn't read or written in the wrong encoding.
 */
export function assertBufferEncoding(chain: EncodingChain | undefined): asserts chain is BufferEncoding | undefined {
    if (chain === 'gzip' || chain?.includes(',')) throw new UnsupportedEncodingError(chain);
}
