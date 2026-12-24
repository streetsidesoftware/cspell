import { promises as fs } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import { resolveSample } from '../test/samples.ts';
import { convertToBTrie, decodeFile, decodeTrie } from './decodeTrie.ts';

describe('decodeTrie', () => {
    // cspell:ignore Mormotomyi Hypsoïdes

    test.each`
        file            | expected
        ${'sci.trie'}   | ${['Mormotomyi\uFEFFa', 'Hypsoïdes']}
        ${'sciV1.trie'} | ${['Mormotomyi\uFEFFa', 'Hypsoïdes']}
    `('decode $file', async ({ file, expected }) => {
        const filePath = resolveSample(file);
        const data = await fs.readFile(filePath);
        const trie = decodeTrie(data);
        const words = [...trie.words()];
        expect(words).toEqual(expect.arrayContaining(expected));
    });
});

describe('decodeFile', () => {
    test('decode sci.trie', async () => {
        const filePath = resolveSample('sci.trie');
        const fileUrl = pathToFileURL(filePath);
        const fileResource = {
            url: fileUrl,
            content: await fs.readFile(fileUrl),
        };
        const trie = await decodeFile(fileResource);
        const words = [...trie.words()];
        expect(words).toEqual(expect.arrayContaining(['Mormotomyi\uFEFFa', 'Hypsoïdes']));
    });

    test('decode sci.trie.gz', async () => {
        const filePath = resolveSample('sci.trie');
        const fileUrl = pathToFileURL(filePath);
        fileUrl.pathname += '.gz';
        const fileResource = {
            url: fileUrl,
            content: gzipSync(await fs.readFile(filePath)),
        };
        const trie = await decodeFile(fileResource);
        const words = [...trie.words()];
        expect(words).toEqual(expect.arrayContaining(['Mormotomyi\uFEFFa', 'Hypsoïdes']));
    });

    test.each`
        kind                | name              | content
        ${'compressed'}     | ${'words.txt'}    | ${gzipSync('one\ntwo\n')}
        ${'not compressed'} | ${'words.txt.gz'} | ${new TextEncoder().encode('one\ntwo\n')}
        ${'a string'}       | ${'words.txt.gz'} | ${'one\ntwo\n'}
    `('decode $name when its content is $kind', async ({ name, content }) => {
        const trie = await decodeFile({ url: new URL(name, 'file:///'), content });
        expect([...trie.words()]).toEqual(['one', 'two']);
    });

    test.each`
        encoding       | name              | content
        ${'UTF-16 LE'} | ${'words.txt'}    | ${encodeUtf16LE('café\nword\n')}
        ${'UTF-16 BE'} | ${'words.txt'}    | ${encodeUtf16BE('café\nword\n')}
        ${'UTF-16 LE'} | ${'words.txt.gz'} | ${gzipSync(encodeUtf16LE('café\nword\n'))}
        ${'UTF-16 BE'} | ${'words.txt.gz'} | ${gzipSync(encodeUtf16BE('café\nword\n'))}
    `('decode a $encoding word list from $name', async ({ name, content }) => {
        const trie = await decodeFile({ url: new URL(name, 'file:///'), content });
        expect([...trie.words()]).toEqual(['café', 'word', '~cafe']);
    });

    // Vitest reports an unhandled rejection as a failure, so this also shows that every error reaches the caller.
    test('reject gzip data that is cut short', async () => {
        const content = gzipSync('word\n'.repeat(10_000)).subarray(0, 50);
        const result = decodeFile({ url: new URL('file:///words.trie.gz'), content });
        await expect(result).rejects.toThrow(
            expect.objectContaining({ message: 'Failed to unzip the data', cause: expect.any(Error) }),
        );
    });
});

describe('convertToBTrie', () => {
    test('convertToBTrie sci.trie', async () => {
        const filePath = resolveSample('sci.trie');
        const fileUrl = pathToFileURL(filePath);
        const fileResource = {
            url: fileUrl,
            content: await fs.readFile(fileUrl),
        };
        const trie = await decodeFile(fileResource);
        const words = [...trie.words()];
        const bTrieFile = await convertToBTrie(fileResource);
        const bTrie = await decodeFile(bTrieFile);
        const bTrieWords = [...bTrie.words()];
        expect(bTrieWords).toEqual(words);
        expect(bTrieFile.url.pathname).toMatch(/sci\.btrie$/);
    });

    test('convertToBTrie sci.trie.gz', async () => {
        const filePath = resolveSample('sci.trie');
        const fileUrl = pathToFileURL(filePath);
        fileUrl.pathname += '.gz';
        const fileResource = {
            url: fileUrl,
            content: gzipSync(await fs.readFile(filePath)),
        };
        const trie = await decodeFile(fileResource);
        const words = [...trie.words()];
        const bTrieFile = await convertToBTrie(fileResource);
        const bTrie = await decodeFile(bTrieFile);
        const bTrieWords = [...bTrie.words()];
        expect(bTrieWords).toEqual(words);
        expect(bTrieFile.url.pathname).toMatch(/sci\.btrie$/);
    });
});

/** Encode as UTF-16 LE with a byte order marker. */
function encodeUtf16LE(text: string): Buffer<ArrayBuffer> {
    return Buffer.from('\uFEFF' + text, 'utf16le');
}

/** Encode as UTF-16 BE with a byte order marker. */
function encodeUtf16BE(text: string): Buffer<ArrayBuffer> {
    return encodeUtf16LE(text).swap16();
}
