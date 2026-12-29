import { promisify } from 'node:util';
import { gzip as zlibGzip } from 'node:zlib';

import type { TArrayBufferView } from '../../types.js';
import { arrayBufferViewToBuffer } from '../nodeBuffer.js';

const gzipToBuffer = promisify(zlibGzip);

/**
 * Compress data anywhere `node:zlib` exists: everywhere but a browser.
 *
 * The result can share its `ArrayBuffer` with other data. Use its `byteOffset` and `byteLength` with its `buffer`.
 */
export async function gzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const buf = await gzipToBuffer(arrayBufferViewToBuffer(data));
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}
