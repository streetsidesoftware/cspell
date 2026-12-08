import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { createTempFolder } from '../../test-util/index.mjs';
import { pathToShow, recordSubstitutedPath } from './pathToShow.js';
import { toFilePathOrHref } from './url.js';

describe('pathToShow', () => {
    const written = '${env:CSPELL_TEST_DIR}/words.txt';

    test('a path without a substitution is shown as is', async () => {
        const file = path.resolve('not-recorded/words.txt');
        expect(await pathToShow(file)).toBe(file);
        expect(await pathToShow(pathToFileURL(file))).toBe(file);
        expect(await pathToShow('https://example.com/words.txt?q=1')).toBe('https://example.com/words.txt?q=1');
    });

    test('a substituted path to a local file that exists names the file, without a query or fragment', async () => {
        const dir = await createTempFolder(import.meta.url, 'found');
        const file = path.join(dir, 'words.txt');
        await fsp.writeFile(file, 'word\n');
        const url = new URL(pathToFileURL(file).href + '?q=hidden#part');
        recordSubstitutedPath(url, written);
        expect(await pathToShow(url)).toBe(file);
    });

    test('a substituted path to a missing file is shown as written', async () => {
        const dir = await createTempFolder(import.meta.url, 'missing');
        const url = pathToFileURL(path.join(dir, 'words.txt'));
        recordSubstitutedPath(url, written);
        expect(await pathToShow(url)).toBe(written);
        expect(await pathToShow(toFilePathOrHref(url))).toBe(written);
    });

    test('a substituted path to a folder is shown as written', async () => {
        const dir = await createTempFolder(import.meta.url, 'folder');
        recordSubstitutedPath(dir, written);
        expect(await pathToShow(dir)).toBe(written);
    });

    test('a substituted remote URL is shown as written', async () => {
        const url = new URL('https://example.com/dicts/words.txt?q=hidden');
        recordSubstitutedPath(url, written);
        expect(await pathToShow(url)).toBe(written);
    });
});
