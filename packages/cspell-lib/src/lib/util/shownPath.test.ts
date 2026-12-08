import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { createTempFolder } from '../../test-util/index.mjs';
import { shownPath } from './shownPath.js';

describe('shownPath', () => {
    const raw = '${env:CSPELL_TEST_DIR}/words.txt';

    test('a local file that exists is named by its path, without a query or fragment', async () => {
        const dir = await createTempFolder(import.meta.url, 'found');
        const file = path.join(dir, 'words.txt');
        await fsp.writeFile(file, 'word\n');
        const url = new URL(pathToFileURL(file).href + '?q=hidden#part');
        expect(await shownPath(url, raw)).toBe(file);
        expect(await shownPath(file, raw)).toBe(file);
    });

    test('a missing file is shown raw', async () => {
        const dir = await createTempFolder(import.meta.url, 'missing');
        expect(await shownPath(path.join(dir, 'words.txt'), raw)).toBe(raw);
    });

    test('a folder is shown raw', async () => {
        const dir = await createTempFolder(import.meta.url, 'folder');
        expect(await shownPath(dir, raw)).toBe(raw);
    });

    test('a remote URL is shown raw', async () => {
        expect(await shownPath('https://example.com/dicts/words.txt?q=hidden', raw)).toBe(raw);
    });
});
