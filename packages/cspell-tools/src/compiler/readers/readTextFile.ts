import { promises as fs } from 'node:fs';

import { decompress } from '../../gzip/index.ts';

const isGzFile = /\.gz$/;

export function readTextFile(filename: string): Promise<string> {
    const content = readFile(filename).then((buffer) => {
        return new TextDecoder(detectEncoding(buffer)).decode(buffer);
    });
    return content;
}

/** Detect the encoding of text from its byte order marker. */
function detectEncoding(data: Uint8Array): 'utf8' | 'utf-16le' | 'utf-16be' {
    if (data[0] === 0xff && data[1] === 0xfe) return 'utf-16le';
    if (data[0] === 0xfe && data[1] === 0xff) return 'utf-16be';
    return 'utf8';
}

export function readFile(filename: string): Promise<Uint8Array<ArrayBuffer>> {
    const content = fs
        .readFile(filename)
        .then(async (buffer) => (isGzFile.test(filename) ? decompress(buffer) : buffer));
    return content;
}

export async function readTextFileLines(filename: string): Promise<string[]> {
    const content = await readTextFile(filename);
    return content.split('\n');
}
