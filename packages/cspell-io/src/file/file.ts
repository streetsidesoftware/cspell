import { getDefaultCSpellIO } from '../CSpellIONode.js';
import { toError } from '../errors/index.js';
import type { BufferEncoding } from '../models/BufferEncoding.js';
import type { Stats } from '../models/index.js';

/**
 * Read the text of a file.
 *
 * A gzip compressed file is decompressed. With `base64`, `base64url`, or `hex`, the result is the bytes of the file as
 * it is stored.
 *
 * @param filename - the file to read.
 * @param encoding - the encoding of the file, `utf8` by default.
 */
export async function readFileText(filename: string | URL, encoding?: BufferEncoding): Promise<string> {
    const fr = await getDefaultCSpellIO().readFile(filename, encoding);
    return fr.getText();
}

/**
 * Read the text of a file in sync mode.
 *
 * @deprecated Use the asynchronous version instead: `readFileText`, or `readFile` in `cspell-lib`.
 */
export function readFileTextSync(filename: string | URL, encoding?: BufferEncoding): string {
    return getDefaultCSpellIO().readFileSync(filename, encoding).getText();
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
