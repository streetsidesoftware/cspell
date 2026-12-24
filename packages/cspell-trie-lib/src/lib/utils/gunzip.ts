/**
 * Unzip gzip data with only what a browser has.
 *
 * This package must work in a browser, so it can't use `node:zlib`.
 */
export async function gunzip(data: ArrayBufferView<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
    // eslint-disable-next-line n/no-unsupported-features/node-builtins
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    try {
        return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (cause) {
        // Node.js gives an error with an empty message.
        throw new Error('Failed to unzip the data', { cause });
    }
}

export function isGZipped(data: Uint8Array): boolean {
    return data[0] === 0x1f && data[1] === 0x8b;
}
