import fs from 'node:fs/promises';

import { describe, expect, test } from 'vitest';

import { compress } from '../../gzip/index.ts';
import { createTestHelper } from '../../test/TestHelper.ts';
import { trieFileReader } from './trieFileReader.ts';

const helper = createTestHelper(import.meta.url);

describe('trieFileReader', () => {
    test.each`
        filename            | compressed
        ${'colors.trie'}    | ${false}
        ${'colors.trie'}    | ${true}
        ${'colors.trie.gz'} | ${false}
        ${'colors.trie.gz'} | ${true}
    `('read $filename, compressed: $compressed', async ({ filename, compressed }) => {
        const data = await fs.readFile(helper.resolveFixture('dicts/colors.trie'));
        helper.createTempDir();
        const file = helper.resolveTemp(filename);
        await fs.writeFile(file, compressed ? await compress(data) : data);

        const reader = await trieFileReader(file);
        expect(reader.hasWord('blue', true)).toBe(true);
        expect(reader.hasWord('hello', true)).toBe(false);
    });
});
