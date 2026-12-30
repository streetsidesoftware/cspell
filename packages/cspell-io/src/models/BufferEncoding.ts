// eslint-disable-next-line unicorn/text-encoding-identifier-case
export type TextEncoding = 'utf-8' | 'utf8' | 'utf16le' | 'utf16be' | 'utf-16le' | 'utf-16be';

export type BinaryEncoding = 'base64' | 'base64url' | 'hex';

export type BufferEncoding = BinaryEncoding | TextEncoding;

export type CompressionEncoding = 'gzip';

/** One encoding of any kind. An {@link EncodingChain} can have several. */
export type AnyEncoding = TextEncoding | BinaryEncoding | CompressionEncoding;

type Separator = ', ' | ',';

// The type checks two names. With three, the union is so large that TypeScript fails on `encoding ?? file.encoding`.
// The last comma has no `Separator`, because `${string}` also matches the space after it.

/**
 * The encodings that were applied to some content, in the order they were applied, separated by commas.
 *
 * For example, `utf8, gzip, base64` is UTF-8 text that was compressed, and then turned into base64.
 *
 * The encodings are `gzip`, `base64`, `base64url`, `hex`, and the text encodings: `utf8`, `utf16le`, and `utf16be`. The
 * text encodings can also be written with a hyphen, such as `utf-8`.
 *
 * The type only checks the first two names. An unknown name is reported when the encoding is used.
 */
export type EncodingChain =
    AnyEncoding | `${AnyEncoding}${Separator}${AnyEncoding}` | `${AnyEncoding}${Separator}${AnyEncoding},${string}`;
