// eslint-disable-next-line unicorn/text-encoding-identifier-case
export type TextEncoding = 'utf-8' | 'utf8' | 'utf16le' | 'utf16be' | 'utf-16le' | 'utf-16be';

export type BufferEncoding = 'base64' | 'base64url' | 'hex' | TextEncoding;

/** One encoding in an {@link EncodingChain}. */
export type ChainEncoding = BufferEncoding | 'gzip';

type Separator = ', ' | ',';

// The type checks two names. With three, the union is so large that TypeScript fails on `encoding ?? file.encoding`.

/**
 * The encodings that were applied to some content, in the order they were applied, separated by commas.
 *
 * For example, `utf8, gzip, base64` is UTF-8 text that was compressed, and then turned into base64.
 *
 * The type only checks the first two names. Any other name must be one of the same encodings.
 */
export type EncodingChain =
    | ChainEncoding
    | `${ChainEncoding}${Separator}${ChainEncoding}`
    | `${ChainEncoding}${Separator}${ChainEncoding},${string}`;
