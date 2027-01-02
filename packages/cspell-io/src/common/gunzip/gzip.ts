/* eslint-disable n/no-unsupported-features/node-builtins */
import type { TArrayBufferView } from '../../models/TArrayBufferView.js';

/**
 * Compress data with only what a browser has.
 *
 * It also works in Node.js, Deno, and Bun 1.3.3 or newer. Older versions of Bun don't have `CompressionStream`.
 */
export async function gzip(data: TArrayBufferView): Promise<Uint8Array<ArrayBuffer>> {
    const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
