import { pathToFileURL } from 'node:url';

import { getDefaultCSpellIO } from 'cspell-io';

/** Read the bytes of a file. Content compressed with gzip is decompressed. */
export async function readFile(filename: string): Promise<Uint8Array<ArrayBuffer>> {
    const file = await getDefaultCSpellIO().readFile(pathToFileURL(filename));
    return file.getBytes();
}
