import { getDefaultCSpellIO } from '../CSpellIONode.js';
import { toError } from '../errors/index.js';
import type { BufferEncoding } from '../models/BufferEncoding.js';
import type { Stats } from '../models/index.js';

/**
 * Read the text of a file.
 *
 * A gzip compressed file is decompressed. A file in `base64`, `base64url`, or `hex` is decoded.
 *
 * @param filename - the file to read.
 * @param encoding - the encoding of the file. Leave it out if you don't know it. By default, UTF-16 is detected if
 *   possible, otherwise it uses `utf8`.
 */
export async function readFileText(filename: string | URL, encoding?: BufferEncoding): Promise<string> {
    const fr = await getDefaultCSpellIO().readFile(filename, encoding);
    return fr.getText();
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
