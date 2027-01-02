/* eslint-disable n/no-unsupported-features/node-builtins */
import type { TArrayBufferView } from '../../models/TArrayBufferView.js';

/**
 * Unzip gzip data in a browser, where `node:zlib` does not exist.
 *
 * No code uses this version yet, only its tests. Keep it: the virtual file system must work in a browser too.
 */
export async function gunzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
