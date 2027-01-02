import { decodeFileResource } from '../common/index.js';
import { toError } from '../lib/errors/index.js';
import type { BufferEncoding } from '../models/BufferEncoding.js';
import type { Stats } from '../models/index.js';
import { getDefaultCSpellIO } from '../platform/node/CSpellIONode.js';

/**
 * Read the text of a file.
 *
 * - A gzip compressed file is decompressed.
 * - If the encoding is `base64`, `base64url`, or `hex`, the file is decoded.
 *
 * @param filename - the file to read.
 * @param encoding - the encoding of the file. By default, UTF-16 is detected if possible, otherwise it uses `utf8`.
 */
export async function readFileText(filename: string | URL, encoding?: BufferEncoding): Promise<string> {
    const file = await getDefaultCSpellIO().readFile(filename, encoding);
    return (await decodeFileResource(file)).getText();
}

export async function getStat(filenameOrUri: string): Promise<Stats | Error> {
    try {
        return await getDefaultCSpellIO().getStat(filenameOrUri);
    } catch (e) {
        return toError(e);
    }
}

export function getStatSync(filenameOrUri: string): Stats | Error {
    try {
        return getDefaultCSpellIO().getStatSync(filenameOrUri);
    } catch (e) {
        return toError(e);
    }
}
