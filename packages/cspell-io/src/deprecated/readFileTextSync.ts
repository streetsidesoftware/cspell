import { gunzipSync } from 'node:zlib';

import { isBinaryEncoding, isGZipped } from '../common/encode-decode.js';
import { CFileResource } from '../common/index.js';
import { getDefaultCSpellIO } from '../CSpellIONode.js';
import type { BufferEncoding } from '../models/BufferEncoding.js';

/**
 * Read the text of a local file in sync mode.
 *
 * A gzip compressed file is decompressed. With `base64`, `base64url`, or `hex`, the result is the bytes of the file as
 * it is stored.
 *
 * @param filename - the file to read.
 * @param encoding - the encoding of the file, `utf8` by default.
 *
 * @deprecated Use the asynchronous version instead: `readFileText`, or `readFile` in `cspell-lib`.
 */
export function readFileTextSync(filename: string | URL, encoding?: BufferEncoding): string {
    const file = getDefaultCSpellIO().readFileSync(filename, encoding);
    const { content } = file;
    if (typeof content === 'string' || !isGZipped(content) || isBinaryEncoding(encoding)) return file.getText();
    return CFileResource.from(file, gunzipSync(content)).getText();
}
