import { assert, assertWithError } from '../errors/assert.js';
import type {
    AnyEncoding,
    BinaryEncoding,
    CompressionEncoding,
    EncodingChain,
    TextEncoding,
} from '../models/BufferEncoding.js';
import type { FileReference, FileResourceContent } from '../models/FileResource.js';
import {
    decodeText,
    determineTextEncoding,
    encodeString,
    isBinaryEncoding,
    isEncodingEqual,
    isGZipped,
    isTextEncoding,
    UnsupportedEncodingError,
} from './encode-decode.js';
import { gunzip, gzip } from './gunzip/index.js';
import { arrayBufferViewToBuffer } from './nodeBuffer.js';

type Bytes = Uint8Array<ArrayBuffer>;
type ContainerEncoding = BinaryEncoding | CompressionEncoding;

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
    const textEncoding = determineTextEncoding(data);
    return isEncodingEqual(textEncoding, 'utf8') ? data : decodeText(data, textEncoding);
}

async function decodeOne(content: FileResourceContent, encoding: AnyEncoding): Promise<FileResourceContent> {
    if (encoding === 'gzip') {
        assert(isGZipped(content), 'The content is not gzip.');
        return gunzip(content);
    }
    if (isBinaryEncoding(encoding)) {
        return encodeString(typeof content === 'string' ? content : decodeText(content, 'utf8'), encoding);
    }
    return typeof content === 'string' ? content : decodeText(content, encoding);
}

export interface EncodedContent {
    content: FileResourceContent;
    encodingChain: EncodingChain | undefined;
}

/**
 * Apply the encodings in `append` to the content, and add them to the end of its chain.
 *
 * Text is in one text encoding at a time, so a text encoding replaces the one at the end of the chain.
 *
 * Without `append`, only a string is encoded, into bytes.
 *
 * @param encodingChain - the chain that the content already has.
 * @param append - the encodings to apply.
 */
export async function appendEncodingToContent(
    content: FileResourceContent,
    encodingChain: EncodingChain | undefined,
    append: EncodingChain | undefined,
): Promise<EncodedContent> {
    let state: EncodeState = { content, chain: parseEncodingChain(encodingChain) };
    const encodings = parseEncodingChain(append);
    if (!encodings.length) state = textToBytes(state);
    for (const next of encodings) {
        state = isTextEncoding(next) ? applyTextEncoding(state, next) : await applyContainerEncoding(state, next);
    }
    return { content: state.content, encodingChain: formatEncodingChain(state.chain) };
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

async function applyContainerEncoding(state: EncodeState, encoding: ContainerEncoding): Promise<EncodeState> {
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

/** Join chains into one, in the order they were applied. */
export function joinEncodingChains(...chains: (EncodingChain | undefined)[]): EncodingChain | undefined {
    return (chains.filter(Boolean).join(', ') || undefined) as EncodingChain | undefined;
}

/** Get all the encodings in one chain. `encoding` is the last one. */
export function fullEncodingChain(
    encodings: Pick<FileReference, 'encoding' | 'encodingChain'>,
): EncodingChain | undefined {
    return joinEncodingChains(encodings.encodingChain, encodings.encoding);
}

function textEncodingAtEnd(chain: readonly AnyEncoding[]): TextEncoding | undefined {
    const last = chain.at(-1);
    return isTextEncoding(last) ? last : undefined;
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
    const isKnown = isTextEncoding(name) || isBinaryEncoding(name) || name === 'gzip';
    assertWithError(isKnown, UnsupportedEncodingError, name);
}

function formatEncodingChain(chain: readonly AnyEncoding[]): EncodingChain | undefined {
    return chain.length ? (chain.join(', ') as EncodingChain) : undefined;
}
