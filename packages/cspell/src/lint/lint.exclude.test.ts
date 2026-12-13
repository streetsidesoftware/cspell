import { promises as fsp } from 'node:fs';
import * as path from 'node:path';

import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import type { LinterCliOptions } from '../options.js';
import { createTempFolder } from '../test/test.helper.js';
import { InMemoryReporter } from '../util/InMemoryReporter.js';
import { runLint } from './lint.js';
import { createLintRequest } from './LintRequest.js';

describe('lint --exclude from inside an installed package', () => {
    let tmp = '';
    let root = '';

    const files = {
        'README.md': 'zqxreadme\n',
        'node_modules/dep/index.md': 'zqxdep\n',
        'fixtures/sample.md': 'zqxsample\n',
        'packages/app/fixtures/broken.md': 'zqxbroken\n',
    };

    beforeAll(async () => {
        tmp = await createTempFolder(import.meta.url);
        root = path.join(tmp, 'node_modules/my-package');
        for (const [file, content] of Object.entries(files)) {
            const filename = path.join(root, file);
            await fsp.mkdir(path.dirname(filename), { recursive: true });
            await fsp.writeFile(filename, content);
        }
        await fsp.writeFile(path.join(root, 'cspell.json'), '{"version": "0.2"}\n');
    });

    afterAll(async () => {
        await fsp.rm(tmp, { recursive: true, force: true });
    });

    async function lint(globs: string[], options: LinterCliOptions): Promise<string[]> {
        const reporter = new InMemoryReporter();
        const config = path.join(root, 'cspell.json');
        await runLint(await createLintRequest(globs, { root, config, ...options }, reporter));
        return reporter.issues.map((i) => i.text).sort();
    }

    test.each`
        exclude                           | expected
        ${'node_modules/'}                | ${['zqxbroken', 'zqxreadme', 'zqxsample']}
        ${'node_modules'}                 | ${['zqxbroken', 'zqxreadme', 'zqxsample']}
        ${'/**/node_modules/**'}          | ${['zqxbroken', 'zqxreadme', 'zqxsample']}
        ${'${cwd}/**/node_modules/**'}    | ${['zqxbroken', 'zqxreadme', 'zqxsample']}
        ${'/node_modules'}                | ${['zqxbroken', 'zqxreadme', 'zqxsample']}
        ${'**/node_modules/**'}           | ${[]}
        ${'/fixtures'}                    | ${['zqxbroken', 'zqxdep', 'zqxreadme']}
        ${'fixtures'}                     | ${['zqxdep', 'zqxreadme']}
        ${['node_modules/', '/fixtures']} | ${['zqxbroken', 'zqxreadme']}
    `('--exclude $exclude', async ({ exclude, expected }) => {
        expect(await lint(['**'], { exclude })).toEqual(expected);
    });

    test('--exclude with --file', async () => {
        const file = ['README.md', 'node_modules/dep/index.md'];
        expect(await lint([], { exclude: 'node_modules/', file })).toEqual(['zqxreadme']);
    });
});

// cspell:ignore zqxreadme zqxdep zqxsample zqxbroken
