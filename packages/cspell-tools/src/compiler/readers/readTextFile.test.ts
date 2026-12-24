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
        filename            | data
        ${'utf8.txt'}       | ${utf8}
        ${'utf8-bom.txt'}   | ${utf8Bom}
        ${'utf16le.txt'}    | ${utf16LE}
        ${'utf16be.txt'}    | ${utf16BE}
        ${'utf8.txt.gz'}    | ${utf8}
        ${'utf16le.txt.gz'} | ${utf16LE}
        ${'utf16be.txt.gz'} | ${utf16BE}
    `('read $filename', async ({ filename, data }) => {
        helper.createTempDir();
        const file = helper.resolveTemp(filename);
        await fs.writeFile(file, filename.endsWith('.gz') ? await compress(data) : data);
        expect(await readTextFile(file)).toBe(text);
    });
});
