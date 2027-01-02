import fs from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, onTestFinished, test, vi } from 'vitest';

import { RequestConfigLoader } from '../request/RequestConfigLoader.js';
import { createTempFolder } from '../test/test.helper.js';
import { asyncIterableToArray } from '../util/async.js';
import { ApplicationError, ConfigReadError } from '../util/errors.js';
import type { CheckResult } from './checkFiles.js';
import { checkFiles } from './checkFiles.js';

describe('checkFiles', () => {
    test('gives back the result of each file, in order', async () => {
        const { a, b, config } = await createFiles();
        const checked = await asyncIterableToArray(checkFiles([b, a], { config }));
        expect(checked.map(({ filename }) => filename)).toEqual([b, a]);
        expect(checked.map(issues)).toEqual([[], ['zqxbad']]);
    });

    test('gives back the error of a file it cannot read', async () => {
        const { a, b, config } = await createFiles();
        const missing = path.join(path.dirname(a), 'missing.txt');
        const checked = await asyncIterableToArray(checkFiles([a, missing, b], { config }));
        expect(checked.map(({ filename }) => filename)).toEqual([a, missing, b]);
        expect(checked.map(({ error }) => error)).toEqual([
            undefined,
            expect.objectContaining({ code: 'ENOENT' }),
            undefined,
        ]);
    });

    test('gives back the error of a file whose own config is broken, and checks the others', async () => {
        const { a, b, config } = await createFiles();
        const nested = path.join(path.dirname(a), 'nested');
        const file = path.join(nested, 'c.txt');
        await fs.mkdir(nested);
        await fs.writeFile(file, 'plain text\n');
        await fs.writeFile(path.join(nested, 'cspell.json'), '{"words": [');
        const checked = await asyncIterableToArray(checkFiles([a, file, b], { config }));
        expect(checked.map(({ filename }) => filename)).toEqual([a, file, b]);
        expect(checked.map(({ error }) => error)).toEqual([undefined, expect.any(ConfigReadError), undefined]);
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
        const loadConfig = vi.spyOn(RequestConfigLoader.prototype, 'loadConfig');
        onTestFinished(() => loadConfig.mockRestore());
        await asyncIterableToArray(checkFiles([a, b, a], { config }));
        expect(loadConfig).toHaveBeenCalledTimes(1);
    });

    test.each`
        config            | comment
        ${'missing.json'} | ${'missing file'}
        ${'https://['}    | ${'malformed URL'}
    `('gives back only the error of a config that is a $comment', async ({ config }) => {
        const { a, b } = await createFiles();
        const checked = await asyncIterableToArray(checkFiles([a, b], { config }));
        expect(checked).toEqual([{ filename: undefined, error: expect.any(ConfigReadError) }]);
    });

    test('gives back only the error of a CSPELL_ROOT that is not a folder', async () => {
        vi.stubEnv('CSPELL_ROOT', 'missing-folder');
        onTestFinished(() => void vi.unstubAllEnvs());
        const { a, b, config } = await createFiles();
        const checked = await asyncIterableToArray(checkFiles([a, b], { config }));
        expect(checked).toEqual([{ filename: undefined, error: expect.any(ApplicationError) }]);
        expect(checked[0].error).not.toBeInstanceOf(ConfigReadError);
    });
});

async function createFiles() {
    const root = await createTempFolder(import.meta.url);
    const a = path.join(root, 'a.txt');
    const b = path.join(root, 'b.txt');
    const config = path.join(root, 'cspell.json');
    await fs.writeFile(a, 'zqxgood zqxbad\n');
    await fs.writeFile(b, 'plain text\n');
    await fs.writeFile(config, JSON.stringify({ words: ['zqxgood'] }));
    return { a, b, config };
}

function issues(checked: CheckResult): string[] {
    if (checked.error) throw checked.error;
    return checked.result.items.filter((item) => item.isError).map((item) => item.text);
}

// cspell:ignore zqxgood zqxbad zqxlater
