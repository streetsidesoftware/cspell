import { promisify } from 'node:util';
import { gunzip as zlibGunzip } from 'node:zlib';

import type { TArrayBufferView } from '../../types.js';
import { arrayBufferViewToBuffer } from '../nodeBuffer.js';

const gunzipToBuffer = promisify(zlibGunzip);

/**
 * Unzip gzip data anywhere `node:zlib` exists: everywhere but a browser.
 *
 * The result can share its `ArrayBuffer` with other data. Use its `byteOffset` and `byteLength` with its `buffer`.
 */
export async function gunzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const buf = await gunzipToBuffer(arrayBufferViewToBuffer(data));
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}
