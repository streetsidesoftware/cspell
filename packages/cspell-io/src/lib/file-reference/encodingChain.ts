import type { EncodingChain } from '../../models/BufferEncoding.js';
import type { ContentEncodings } from '../../models/FileResource.js';

/** Join chains into one, in the order they were applied. */
export function joinEncodingChains(...chains: (EncodingChain | undefined)[]): EncodingChain | undefined {
    return (chains.filter(Boolean).join(', ') || undefined) as EncodingChain | undefined;
}

/** Combine `encodingChain` and `encoding` into one chain. `encoding` is at the end. */
export function resolveEncodingChain(encodings: ContentEncodings): EncodingChain | undefined {
    return joinEncodingChains(encodings.encodingChain, encodings.encoding);
}
