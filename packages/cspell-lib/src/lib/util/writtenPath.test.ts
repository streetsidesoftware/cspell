import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { createTempFolder } from '../../test-util/index.mjs';
import { writtenPathToShow } from './writtenPath.js';

describe('writtenPathToShow', () => {
    const written = '${env:CSPELL_TEST_DIR}/words.txt';

    test('a local file that exists is named by its path, without a query or fragment', async () => {
        const dir = await createTempFolder(import.meta.url, 'found');
        const file = path.join(dir, 'words.txt');
        await fsp.writeFile(file, 'word\n');
        const url = new URL(pathToFileURL(file).href + '?q=hidden#part');
        expect(await writtenPathToShow(url, written)).toBe(file);
        expect(await writtenPathToShow(file, written)).toBe(file);
    });

    test('a missing file is shown as written', async () => {
        const dir = await createTempFolder(import.meta.url, 'missing');
        expect(await writtenPathToShow(path.join(dir, 'words.txt'), written)).toBe(written);
    });

    test('a folder is shown as written', async () => {
        const dir = await createTempFolder(import.meta.url, 'folder');
        expect(await writtenPathToShow(dir, written)).toBe(written);
    });

    test('a remote URL is shown as written', async () => {
        expect(await writtenPathToShow('https://example.com/dicts/words.txt?q=hidden', written)).toBe(written);
    });
});
