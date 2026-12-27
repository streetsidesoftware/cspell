import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Issue } from '@cspell/cspell-types';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { console } from '../console.js';
import type { ConfigTrustLevel, LinterCliOptions } from '../options.js';
import { InMemoryReporter } from '../reporters/index.js';
import { pathFixtures } from '../test/test.helper.js';
import { asyncIterableToArray } from '../util/async.js';
import * as App from './application.js';

const fixture = path.join(pathFixtures, 'features/trust-level');
const codeFile = path.join(fixture, 'code/sample.txt');
const specifiedConfig = path.join(fixture, 'specified/cspell.config.mjs');
const slowConfig = path.join(fixture, 'specified/slow.config.mjs');
const envConfig = path.join(fixture, 'specified/env.json');
const silentReporter = path.join(fixture, 'silent-reporter.mjs');
const jsonReporter = '@cspell/cspell-json-reporter';

/**
 * Make the fixtures count as files of a project. In this repo, a loader takes them as part of cspell.
 */
vi.mock('cspell-lib', async (importOriginal) => {
    const lib = await importOriginal<typeof import('cspell-lib')>();
    const createConfigLoader: typeof lib.createConfigLoader = (...args) => {
        const loader = lib.createConfigLoader(...args);
        const { cspellConfigFileReaderWriter: files } = loader as unknown as {
            cspellConfigFileReaderWriter: { setTrustedUrls: (urls: URL[]) => void };
        };
        const setTrustedUrls = files.setTrustedUrls.bind(files);
        files.setTrustedUrls = () => setTrustedUrls([new URL('../../../cspell-bundled-dicts/', import.meta.url)]);
        return loader;
    };
    return { ...lib, createConfigLoader };
});

beforeEach(() => {
    vi.stubEnv('CSPELL_TRUST_LEVEL', undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

describe('lint', () => {
    test.each`
        trustLevel   | folder           | issues                            | comment
        ${undefined} | ${'code'}        | ${['specifiedword']}              | ${'a JavaScript config is used by default'}
        ${'full'}    | ${'code'}        | ${['specifiedword']}              | ${'a JavaScript config is used'}
        ${'low'}     | ${'code'}        | ${['foundword', 'specifiedword']} | ${'a JavaScript config is skipped'}
        ${'zero'}    | ${'code'}        | ${['foundword', 'specifiedword']} | ${'a JavaScript config is skipped'}
        ${'low'}     | ${'data'}        | ${['specifiedword']}              | ${'a JSON config applies'}
        ${'zero'}    | ${'data'}        | ${['specifiedword']}              | ${'a JSON config applies'}
        ${'full'}    | ${'data-import'} | ${['foundword']}                  | ${'a JSON config imports a JavaScript config'}
    `('$trustLevel, found in $folder: $comment', async ({ trustLevel, folder, issues }) => {
        const result = await lint(folder, { trustLevel, reporter: ['default'] });
        expect(result.issues).toEqual(issues);
        expect(result.errors).toEqual([]);
    });

    test.each(['low', 'zero'] as const)(
        '%s: a found config that imports a JavaScript config is an error',
        async (trustLevel) => {
            const result = await lint('data-import', { trustLevel });
            expect(result.errors).toEqual([expect.stringContaining('base.config.mjs')]);
        },
    );

    test.each`
        trustLevel | source
        ${'full'}  | ${'config'}
        ${'low'}   | ${'config'}
        ${'full'}  | ${'CSPELL_CONFIG_PATH'}
        ${'low'}   | ${'CSPELL_CONFIG_PATH'}
        ${'low'}   | ${'CSPELL_DEFAULT_CONFIG_PATH'}
    `('$trustLevel: a config specified by $source is used, with its import', async ({ trustLevel, source }) => {
        // Search no further than the fixture, so CSPELL_DEFAULT_CONFIG_PATH is used.
        const search = { configSearch: false, stopConfigSearchAt: [fixture] };
        const result = await lint('code', { ...specifyConfig(source), ...search, trustLevel, reporter: ['default'] });
        expect(result.issues).toEqual(['foundword']);
        expect(result.errors).toEqual([]);
    });

    test.each(['config', 'CSPELL_CONFIG_PATH'])(
        'zero: a JavaScript config specified by %s is an error',
        async (source) => {
            const result = await lint('code', { ...specifyConfig(source), trustLevel: 'zero' });
            expect(result.errors).toEqual([expect.stringContaining('cspell.config.mjs')]);
        },
    );

    test('zero: a JavaScript config specified by CSPELL_DEFAULT_CONFIG_PATH is ignored', async () => {
        const options = { ...specifyConfig('CSPELL_DEFAULT_CONFIG_PATH'), stopConfigSearchAt: [fixture] };
        const result = await lint('code', { ...options, trustLevel: 'zero' });
        expect(result.issues).toEqual(['foundword', 'specifiedword']);
        expect(result.errors).toEqual([]);
    });

    test.each`
        trustLevel | issues
        ${'full'}  | ${[]}
        ${'low'}   | ${['foundword']}
    `(
        '$trustLevel: the config found near a file, next to a specified config, leaves $issues',
        async ({ trustLevel, issues }) => {
            const options: LinterCliOptions = { config: specifiedConfig, trustLevel, reporter: ['default'] };
            const result = await lint('.', options, 'code/sample.txt');
            expect(result.issues).toEqual(issues);
            expect(result.errors).toEqual([]);
        },
    );

    test.each`
        trustLevel | folder    | options                           | usesDefault
        ${'full'}  | ${'data'} | ${{}}                             | ${false}
        ${'low'}   | ${'data'} | ${{}}                             | ${true}
        ${'zero'}  | ${'data'} | ${{}}                             | ${true}
        ${'low'}   | ${'data'} | ${{ reporter: [silentReporter] }} | ${false}
        ${'zero'}  | ${'data'} | ${{ reporter: ['default'] }}      | ${true}
        ${'low'}   | ${'code'} | ${{ config: specifiedConfig }}    | ${false}
    `('$trustLevel: reporters for $folder $options', async ({ trustLevel, folder, options, usesDefault }) => {
        const result = await lint(folder, { ...options, trustLevel });
        expect(result.usedReporter).toBe(usesDefault);
    });

    test('zero: a reporter shipped with cspell is used', async () => {
        const log = vi.spyOn(console, 'log').mockReturnValue();
        const result = await lint('code', { reporter: [jsonReporter], trustLevel: 'zero' });
        expect(result.usedReporter).toBe(false);
        const output: { issues: Issue[] } = JSON.parse(log.mock.lastCall?.[0]);
        expect(output.issues.map((issue) => issue.text).sort()).toEqual(['foundword', 'specifiedword']);
    });

    test.each([
        silentReporter,
        pathToFileURL(silentReporter).href,
        './silent-reporter.mjs',
        '../trust-level/silent-reporter.mjs',
        'fixture-reporter',
        '@cspell/cspell-json-reporter/dist/index.js',
        '@cspell/unknown-reporter',
        'data:text/javascript,export function getReporter() { return {}; }',
    ])('zero: the specified reporter %s can not be used, so no file is checked', async (reporter) => {
        vi.spyOn(process, 'cwd').mockReturnValue(fixture);
        const result = await lint('code', { reporter: ['default', reporter], trustLevel: 'zero' });
        expect(result.errors).toEqual([
            expect.stringContaining(`Failed to load reporter ${reporter}: It can't be used at`),
        ]);
        expect(result.issues).toEqual([]);
        expect(result.runResult).toEqual(expect.objectContaining({ files: 0, errors: 1 }));
    });

    test('zero: a package that is not a reporter is an error, and no file is checked', async () => {
        const result = await lint('code', { reporter: ['@cspell/cspell-types'], trustLevel: 'zero' });
        expect(result.errors).toEqual([expect.stringContaining('Failed to load reporter @cspell/cspell-types: ')]);
        expect(result.runResult).toEqual(expect.objectContaining({ files: 0, errors: 1 }));
    });

    test.each(['./silent-reporter.mjs', 'fixture-reporter'])(
        'low: the reporter %s is found from the current folder',
        async (reporter) => {
            vi.spyOn(process, 'cwd').mockReturnValue(fixture);
            const result = await lint('code', { reporter: [reporter], trustLevel: 'low' });
            expect(result.errors).toEqual([]);
            expect(result.usedReporter).toBe(false);
        },
    );

    test('`${env:NAME}` is an error below full', async () => {
        vi.stubEnv('CSPELL_TEST_DICT_DIR', path.join(fixture, 'specified'));
        const full = await lint('code', { config: envConfig, trustLevel: 'full' });
        expect(full.errors).toEqual([]);
        const low = await lint('code', { config: envConfig, trustLevel: 'low' });
        expect(low.errors).toEqual([expect.stringContaining('CSPELL_TEST_DICT_DIR')]);
    });

    test('CSPELL_TRUST_LEVEL limits the option', async () => {
        vi.stubEnv('CSPELL_TRUST_LEVEL', 'low');
        const result = await lint('code', { trustLevel: 'full' });
        expect(result.issues).toEqual(['foundword', 'specifiedword']);
    });
});

describe('overlapping calls at low', () => {
    type ConfigOption = Pick<LinterCliOptions, 'config'>;
    const slow: ConfigOption = { config: slowConfig };

    beforeEach(() => {
        vi.spyOn(process, 'cwd').mockReturnValue(fixture);
    });

    const calls = {
        lint: async (options: ConfigOption) => {
            const useOptions: LinterCliOptions = { ...options, trustLevel: 'low', reporter: ['default'] };
            return (await lint('.', useOptions, 'code/sample.txt')).issues;
        },
        checkText: async (options: ConfigOption) => checkText({ ...options, trustLevel: 'low' }),
    };
    const names = Object.keys(calls) as (keyof typeof calls)[];

    test.each(names)('%s: with and without a slow specified config', async (name) => {
        const call = calls[name];
        const results = await Promise.all([call(slow), call({}), call(slow), call({})]);
        const [specified, notSpecified] = [['foundword'], ['foundword', 'specifiedword']];
        expect(results).toEqual([specified, notSpecified, specified, notSpecified]);
    });

    test.each(names)('%s: several with the same specified config', async (name) => {
        const results = await Promise.all([1, 2, 3, 4].map(() => calls[name](slow)));
        expect(results).toEqual([1, 2, 3, 4].map(() => ['foundword']));
    });
});

describe('the other commands use the level', () => {
    type Options = Pick<LinterCliOptions, 'trustLevel'>;

    /** Each gives `true` when the JavaScript config found from the current folder is used. */
    const commands = {
        checkText: async (options: Options) => !(await checkText(options)).includes('foundword'),
        trace: async (options: Options) =>
            (await asyncIterableToArray(App.trace(['foundword'], options))).flat().some((r) => r.found),
        suggestions: async (options: Options) => {
            const results = await asyncIterableToArray(App.suggestions(['foundword'], options));
            return results.some((r) => r.suggestions.some((s) => s.word === 'foundword'));
        },
        listDictionaries: async (options: Options) =>
            (await App.listDictionaries(options)).some((r) => r.name === '[words]'),
    };

    test.each(Object.keys(commands) as (keyof typeof commands)[])('%s', async (name) => {
        vi.spyOn(process, 'cwd').mockReturnValue(path.join(fixture, 'code'));
        expect(await commands[name]({ trustLevel: 'full' })).toBe(true);
        expect(await commands[name]({ trustLevel: 'low' })).toBe(false);
        await expect(commands[name]({ trustLevel: 'high' as ConfigTrustLevel })).rejects.toThrow('must be "full"');
    });
});

async function lint(folder: string, options: LinterCliOptions, file = 'sample.txt') {
    const reporter = new InMemoryReporter();
    await App.lint([file], { root: path.join(fixture, folder), ...options }, reporter);
    return {
        issues: reporter.issues.map((issue) => issue.text).sort(),
        errors: reporter.errors.map((error) => String(error)),
        usedReporter: !!reporter.runResult,
        runResult: reporter.runResult,
    };
}

async function checkText(options: Pick<LinterCliOptions, 'config' | 'trustLevel'>): Promise<string[]> {
    const { items } = await App.checkText(codeFile, options);
    return items.filter((item) => item.isError).map((item) => item.text);
}

function specifyConfig(source: string): LinterCliOptions {
    if (source === 'config') return { config: specifiedConfig };
    vi.stubEnv(source, specifiedConfig);
    return {};
}

// cspell:ignore unstub foundword specifiedword
