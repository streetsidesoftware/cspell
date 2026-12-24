import { decompressFileResource } from '../common/index.js';
import { getDefaultCSpellIO } from '../CSpellIONode.js';
import { toError } from '../errors/index.js';
import type { BufferEncoding } from '../models/BufferEncoding.js';
import type { Stats } from '../models/index.js';

export async function readFileText(filename: string | URL, encoding?: BufferEncoding): Promise<string> {
    const fr = await getDefaultCSpellIO().readFile(filename, encoding);
    // Base64 and hex are the bytes of the file as they are, still compressed.
    if (encoding === 'base64' || encoding === 'base64url' || encoding === 'hex') return fr.getText();
    return (await decompressFileResource(fr)).getText();
}

/**
 * Read the text of a file in sync mode.
 * @deprecated Use `readFileText` instead.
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
