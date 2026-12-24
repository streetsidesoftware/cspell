import fs from 'node:fs/promises';

import { describe, expect, test } from 'vitest';

import { compress } from '../../gzip/index.ts';
import { createTestHelper } from '../../test/TestHelper.ts';
import { readTextFile } from './readTextFile.ts';

const helper = createTestHelper(import.meta.url);

const text = 'café\nnaïve\n東京\n';

const utf8 = Buffer.from(text, 'utf8');
const utf8Bom = Buffer.from('\uFEFF' + text, 'utf8');
const utf16LE = Buffer.from('\uFEFF' + text, 'utf16le');
const utf16BE = Buffer.from(utf16LE).swap16();

describe('readTextFile', () => {
    test.each`
        filename            | data       | compressed
        ${'utf8.txt'}       | ${utf8}    | ${false}
        ${'utf8-bom.txt'}   | ${utf8Bom} | ${false}
        ${'utf16le.txt'}    | ${utf16LE} | ${false}
        ${'utf16be.txt'}    | ${utf16BE} | ${false}
        ${'utf8.txt.gz'}    | ${utf8}    | ${true}
        ${'utf16le.txt.gz'} | ${utf16LE} | ${true}
        ${'utf16be.txt.gz'} | ${utf16BE} | ${true}
        ${'utf8.txt'}       | ${utf8}    | ${true}
        ${'utf8.txt.gz'}    | ${utf8}    | ${false}
    `('read $filename, compressed: $compressed', async ({ filename, data, compressed }) => {
        helper.createTempDir();
        const file = helper.resolveTemp(filename);
        await fs.writeFile(file, compressed ? await compress(data) : data);
        expect(await readTextFile(file)).toBe(text);
    });
});
