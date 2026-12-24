export async function gunzip(data: ArrayBufferView<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
    // eslint-disable-next-line n/no-unsupported-features/node-builtins
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
