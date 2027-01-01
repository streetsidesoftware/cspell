import { pathToFileURL } from 'node:url';

import { getDefaultVirtualFs } from 'cspell-io';

/** Read the bytes of a file. Content compressed with gzip is decompressed. */
export async function readFile(filename: string): Promise<Uint8Array<ArrayBuffer>> {
    // Always a path, even when the filename looks like a web address.
    const file = await getDefaultVirtualFs().fs.readFile(pathToFileURL(filename));
    return file.getBytes();
}
