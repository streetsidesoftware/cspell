import type { TArrayBufferView } from '../types.js';
import type { BufferEncodingExt } from './BufferEncoding.js';
import { encodeString } from './encode-decode.js';

export function encoderTransformer(
    iterable: Iterable<string>,
    encoding?: BufferEncodingExt,
): Iterable<TArrayBufferView>;
export function encoderTransformer(
    iterable: AsyncIterable<string>,
    encoding?: BufferEncodingExt,
): AsyncIterable<TArrayBufferView>;
export function encoderTransformer(
    iterable: Iterable<string> | AsyncIterable<string>,
    encoding?: BufferEncodingExt,
): Iterable<TArrayBufferView> | AsyncIterable<TArrayBufferView>;
export function encoderTransformer(
    iterable: Iterable<string> | AsyncIterable<string>,
    encoding?: BufferEncodingExt,
): Iterable<TArrayBufferView> | AsyncIterable<TArrayBufferView> {
    return isAsyncIterable(iterable) ? encoderAsyncIterable(iterable, encoding) : encoderIterable(iterable, encoding);
}

function* encoderIterable(iterable: Iterable<string>, encoding?: BufferEncodingExt): Iterable<TArrayBufferView> {
    let useBom = true;

    for (const chunk of iterable) {
        yield encodeString(chunk, encoding, useBom);
        useBom = false;
    }
}

async function* encoderAsyncIterable(
    iterable: Iterable<string> | AsyncIterable<string>,
    encoding?: BufferEncodingExt,
): AsyncIterable<TArrayBufferView> {
    let useBom = true;

    for await (const chunk of iterable) {
        yield encodeString(chunk, encoding, useBom);
        useBom = false;
    }
}

function isAsyncIterable<T>(v: Iterable<T> | AsyncIterable<T>): v is AsyncIterable<T> {
    return v && typeof v === 'object' && !!(<AsyncIterable<T>>v)[Symbol.asyncIterator];
}
