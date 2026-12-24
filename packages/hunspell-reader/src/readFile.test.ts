/* eslint-disable unicorn/text-encoding-identifier-case */
import fs from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import { IterableHunspellReaderLegacy } from './IterableHunspellReaderLegacy.js';
import { readFile } from './readFile.js';

const tempDir = path.join(import.meta.dirname, '../temp/readFile.test.ts');

describe('readFile', () => {
    test.each`
        filename            | compressed
        ${'plain.dic'}      | ${false}
        ${'compressed.dic'} | ${true}
        ${'a#b%20 c.dic'}   | ${false}
    `('read $filename', async ({ filename, compressed }) => {
        // The byte e9 is not valid UTF-8 on its own.
        const data = Buffer.from('café\n', 'latin1');
        const file = await writeTemp(filename, compressed ? gzipSync(data) : data);
        expect(Buffer.from(await readFile(file))).toEqual(data);
    });

    test('a filename that looks like a URL', async () => {
        await expect(readFile('data:,text')).rejects.toThrow();
    });

    test('a missing file', async () => {
        await expect(readFile(path.join(tempDir, 'missing.dic'))).rejects.toThrow('ENOENT');
    });
});

describe('createFromFiles', () => {
    test.each`
        set            | encoding    | compressed
        ${'UTF-8'}     | ${'utf8'}   | ${false}
        ${'UTF-8'}     | ${'utf8'}   | ${true}
        ${'ISO8859-1'} | ${'latin1'} | ${false}
        ${'ISO8859-1'} | ${'latin1'} | ${true}
    `('SET $set, compressed: $compressed', async ({ set, encoding, compressed }) => {
        const affData = Buffer.from(`SET ${set}\nSFX A Y 1\nSFX A 0 é .\n`, encoding);
        const dicData = Buffer.from('2\ncafé\npass/A\n', encoding);
        const name = `${set}-${compressed}`;
        const aff = await writeTemp(`${name}.aff`, compressed ? gzipSync(affData) : affData);
        const dic = await writeTemp(`${name}.dic`, compressed ? gzipSync(dicData) : dicData);

        const reader = await IterableHunspellReaderLegacy.createFromFiles(aff, dic);
        expect([...reader]).toEqual(['café', 'pass', 'passé']);
    });
});

async function writeTemp(filename: string, data: Uint8Array): Promise<string> {
    const file = path.join(tempDir, filename);
    await fs.mkdir(tempDir, { recursive: true });
    await fs.writeFile(file, data);
    return file;
}
