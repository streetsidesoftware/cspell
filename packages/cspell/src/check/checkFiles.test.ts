import fs from 'node:fs/promises';
import path from 'node:path';

import { getDefaultConfigLoader } from 'cspell-lib';
import { describe, expect, onTestFinished, test, vi } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import { ConfigReadError } from '../util/errors.js';
import type { CheckedFile } from './checkFiles.js';
import { checkFiles } from './checkFiles.js';

describe('checkFiles', () => {
    test('gives back the result of each file, in order', async () => {
        const { a, b, config } = await createFiles();
        const checked = await toArray(checkFiles([b, a], { config }));
        expect(checked.map(({ filename }) => filename)).toEqual([b, a]);
        expect(checked.map(issues)).toEqual([[], ['zqxbad']]);
    });

    test('gives back the error of a file it cannot read', async () => {
        const { a, b, config } = await createFiles();
        const missing = path.join(path.dirname(a), 'missing.txt');
        const checked = await toArray(checkFiles([a, missing, b], { config }));
        expect(checked.map(({ filename }) => filename)).toEqual([a, missing, b]);
        expect(checked.map(({ error }) => error)).toEqual([
            undefined,
            expect.objectContaining({ code: 'ENOENT' }),
            undefined,
        ]);
    });

    test('does not check a file before its result is asked for', async () => {
        const { a, b, config } = await createFiles();
        const results: string[][] = [];
        for await (const checked of checkFiles([a, b], { config })) {
            results.push(issues(checked));
            await fs.writeFile(b, 'zqxlater\n');
        }
        expect(results).toEqual([['zqxbad'], ['zqxlater']]);
    });

    test('loads the config once', async () => {
        const { a, b, config } = await createFiles();
        const readConfigFile = vi.spyOn(getDefaultConfigLoader(), 'readConfigFile');
        onTestFinished(() => readConfigFile.mockRestore());
        await toArray(checkFiles([a, b, a], { config }));
        expect(readConfigFile.mock.calls.filter(([file]) => file === config)).toHaveLength(1);
    });

    test('throws when the config cannot be read', async () => {
        const { a } = await createFiles();
        const config = path.join(path.dirname(a), 'missing.json');
        await expect(toArray(checkFiles([a], { config }))).rejects.toThrow(ConfigReadError);
    });
});

async function createFiles() {
    const root = await createTempFolder(import.meta.url, 'files');
    const a = path.join(root, 'a.txt');
    const b = path.join(root, 'b.txt');
    const config = path.join(root, 'cspell.json');
    await fs.writeFile(a, 'zqxgood zqxbad\n');
    await fs.writeFile(b, 'plain text\n');
    await fs.writeFile(config, JSON.stringify({ words: ['zqxgood'] }));
    return { a, b, config };
}

function issues(checked: CheckedFile): string[] {
    if (checked.error) throw checked.error;
    return checked.result.items.filter((item) => item.isError).map((item) => item.text);
}

async function toArray<T>(items: AsyncIterable<T>): Promise<T[]> {
    const result: T[] = [];
    for await (const item of items) result.push(item);
    return result;
}

// cspell:ignore zqxgood zqxbad zqxlater
