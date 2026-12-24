/* eslint-disable n/no-unsupported-features/node-builtins */
import type { TArrayBufferView } from '../../types.js';

/**
 * Unzip gzip data in a browser, where `node:zlib` does not exist.
 *
 * Unlike `gunzip.ts`, it might reject data with several gzip members. That depends on the platform.
 *
 * Only its tests use it so far. It is for a browser build of this package.
 */
export async function gunzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
