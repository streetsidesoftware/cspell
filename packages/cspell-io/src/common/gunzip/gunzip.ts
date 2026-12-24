import { promisify } from 'node:util';
import type { ZlibOptions } from 'node:zlib';
import { gunzip as zlibGunzip } from 'node:zlib';

import type { TArrayBufferView } from '../../types.js';
import { arrayBufferViewToBuffer } from '../nodeBuffer.js';

const gunzipToBuffer = promisify<Uint8Array, ZlibOptions, Buffer<ArrayBuffer>>(zlibGunzip);

/** The default of 16 KB makes large files slower than `gunzipSync`. */
const chunkSize = 256 * 1024;

/**
 * Unzip gzip data anywhere `node:zlib` exists: everywhere but a browser.
 *
 * The result can share its `ArrayBuffer` with other data. Use its `byteOffset` and `byteLength` with its `buffer`.
 */
export async function gunzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const buf = await gunzipToBuffer(arrayBufferViewToBuffer(data), { chunkSize });
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}
