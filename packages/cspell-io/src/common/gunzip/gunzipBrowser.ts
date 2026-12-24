/* eslint-disable n/no-unsupported-features/node-builtins */
import type { TArrayBufferView } from '../../types.js';

/**
 * Unzip gzip data in a browser, where `node:zlib` does not exist.
 *
 * Unlike `gunzip.ts`, it rejects data with anything after the first gzip member.
 *
 * Only its tests use it so far. It is for a browser build of this package.
 */
export async function gunzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
