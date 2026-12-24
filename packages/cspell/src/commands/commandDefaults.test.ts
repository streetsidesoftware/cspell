import * as path from 'node:path';

import { unknownWordsChoices } from '@cspell/cspell-types';
import type { Option } from 'commander';
import { Command } from 'commander';
import { describe, expect, test, vi } from 'vitest';

import * as App from '../application/index.js';
import { calcCacheSettings } from '../lint/cache/index.js';
import { extractUnknownWordsConfig } from '../lint/index.js';
import type { ReportChoices } from '../options.js';
import { pathFixtures } from '../test/test.helper.js';
import { commandInit } from './commandInit.js';
import { commandLint } from './commandLint.js';

vi.mock('../application/index.js', async (importOriginal) => {
    const original = await importOriginal<typeof import('../application/index.js')>();
    return {
        ...original,
        lint: vi.fn(async () => ({ files: 1, filesWithIssues: new Set<string>(), issues: 0, errors: 0 })),
        createInit: vi.fn(async () => undefined),
    };
});

const mockLint = vi.mocked(App.lint);
const mockCreateInit = vi.mocked(App.createInit);

describe('defaults shown in the help', () => {
    test.each`
        args                                    | expected
        ${[]}                                   | ${{}}
        ${['--cache-strategy', 'content']}      | ${{ cacheStrategy: 'content' }}
        ${['--cache-location', '.cspellcache']} | ${{ cacheLocation: '.cspellcache' }}
        ${['--root', '.']}                      | ${{ root: '.' }}
        ${['--report', 'all']}                  | ${{ report: 'all' }}
    `('lint passes only typed values $args', async ({ args, expected }) => {
        mockLint.mockClear();
        await runCommands([...process.argv.slice(0, 2), 'lint', 'README.md', ...args]);
        const options = mockLint.mock.calls[0][1];
        const shown = {
            cacheStrategy: options.cacheStrategy,
            cacheLocation: options.cacheLocation,
            root: options.root,
            report: options.report,
        };
        expect(shown).toEqual({
            cacheStrategy: undefined,
            cacheLocation: undefined,
            root: undefined,
            report: undefined,
            ...expected,
        });
    });

    test.each`
        args                    | expected
        ${[]}                   | ${undefined}
        ${['--format', 'yaml']} | ${'yaml'}
    `('init passes only typed values $args', async ({ args, expected }) => {
        mockCreateInit.mockClear();
        await runCommands([...process.argv.slice(0, 2), 'init', ...args]);
        expect(mockCreateInit.mock.calls[0][0].format).toBe(expected);
    });

    test('lint shows the defaults the code applies', async () => {
        const command = commandLint(new Command(), {});
        const root = path.join(pathFixtures, 'features');
        const settings = await calcCacheSettings({}, {}, root, '1.0.0');

        expect(defaultOf(command, '--cache-strategy')).toBe(settings.cacheStrategy);
        expect(path.resolve(root, String(defaultOf(command, '--cache-location')))).toBe(settings.cacheLocation);
        // The lint request uses the current directory when no root is given.
        expect(path.resolve(String(defaultOf(command, '--root')))).toBe(process.cwd());
        // cspell-lib reports all unknown words when `unknownWords` isn't set.
        expect(
            extractUnknownWordsConfig({ report: defaultOf(command, '--report') as ReportChoices }).unknownWords,
        ).toBe(unknownWordsChoices.ReportAll);
    });
});

function defaultOf(command: Command, flag: string): unknown {
    const option: Option | undefined = command.options.find((option) => option.long === flag);
    return option?.defaultValue;
}

async function runCommands(args: string[]): Promise<void> {
    const prog = new Command();
    commandLint(prog, { isDefault: true });
    commandInit(prog);
    await prog.parseAsync(args);
}
