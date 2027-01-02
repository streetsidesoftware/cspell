import type { TArrayBufferView } from '../models/TArrayBufferView.js';

/**
 * Treat a TArrayBufferView as a Uint8Array.
 * The Uint8Array will share the same underlying ArrayBuffer.
 * @param data - source data
 * @returns Uint8Array
 */
export function toUint8Array(data: TArrayBufferView): Uint8Array<ArrayBuffer>;
export function toUint8Array(data: ArrayBufferView): Uint8Array;
export function toUint8Array(data: ArrayBufferView): Uint8Array {
    if (data instanceof Uint8Array) {
        return data;
    }
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}
