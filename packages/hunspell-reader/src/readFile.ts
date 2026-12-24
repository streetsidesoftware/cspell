import { pathToFileURL } from 'node:url';

import { getDefaultCSpellIO } from 'cspell-io';

/** Read the bytes of a file. Content compressed with gzip is decompressed. */
export async function readFile(filename: string): Promise<Uint8Array<ArrayBuffer>> {
    // A URL keeps `cspell-io` from treating the filename as a web address.
    const file = await getDefaultCSpellIO().readFile(pathToFileURL(filename));
    return file.getBytes();
}
