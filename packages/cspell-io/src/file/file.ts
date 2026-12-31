import { decodeFileResource } from '../common/index.js';
import { getDefaultCSpellIO } from '../CSpellIONode.js';
import { toError } from '../errors/index.js';
import type { EncodingChain } from '../models/BufferEncoding.js';
import type { Stats } from '../models/index.js';

/**
 * Read the text of a file.
 *
 * Gzip compressed content is decompressed, even if `encoding` doesn't say that it is compressed.
 *
 * @param filename - the file to read.
 * @param encoding - the encoding of the file, if it is known, such as `utf8` or `utf8, base64`. It is always used, even
 *   if the content looks different. By default, UTF-16 is detected if possible, otherwise it uses `utf8`.
 */
export async function readFileText(filename: string | URL, encoding?: EncodingChain): Promise<string> {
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
