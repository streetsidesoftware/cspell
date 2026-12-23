import * as path from 'node:path';

import { getDefaultConfigLoader } from 'cspell-lib';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import * as App from './application.mjs';
import type { ConfigTrustLevel, LinterCliOptions } from './options.js';
import { pathFixtures } from './test/test.helper.js';
import { asyncIterableToArray } from './util/async.js';
import { InMemoryReporter } from './util/InMemoryReporter.js';

const fixture = path.join(pathFixtures, 'features/trust-level');
const namedConfig = path.join(fixture, 'named/cspell.config.mjs');
const envConfig = path.join(fixture, 'named/env.json');
const silentReporter = path.join(fixture, 'silent-reporter.mjs');

beforeAll(trustOnlyBundledDictionaries);

beforeEach(() => {
    vi.stubEnv('CSPELL_TRUST_LEVEL', undefined);
    getDefaultConfigLoader().setIsTrusted(true);
    getDefaultConfigLoader().setContext({});
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

describe('lint', () => {
    test.each`
        trustLevel   | folder           | issues                        | comment
        ${undefined} | ${'code'}        | ${['namedword']}              | ${'a JavaScript config runs by default'}
        ${'full'}    | ${'code'}        | ${['namedword']}              | ${'a JavaScript config runs'}
        ${'low'}     | ${'code'}        | ${['foundword', 'namedword']} | ${'a JavaScript config is skipped'}
        ${'zero'}    | ${'code'}        | ${['foundword', 'namedword']} | ${'a JavaScript config is skipped'}
        ${'low'}     | ${'data'}        | ${['namedword']}              | ${'a JSON config applies'}
        ${'zero'}    | ${'data'}        | ${['namedword']}              | ${'a JSON config applies'}
        ${'full'}    | ${'data-import'} | ${['foundword']}              | ${'a JSON config imports a JavaScript config'}
    `('$trustLevel, found in $folder: $comment', async ({ trustLevel, folder, issues }) => {
        const result = await lint(folder, { trustLevel, reporter: ['default'] });
        expect(result.issues).toEqual(issues);
        expect(result.errors).toEqual([]);
    });

    test.each`
        trustLevel
        ${'low'}
        ${'zero'}
    `('$trustLevel: a found config that imports a JavaScript config is an error', async ({ trustLevel }) => {
        const result = await lint('data-import', { trustLevel });
        expect(result.errors).toEqual([expect.stringContaining('base.config.mjs')]);
    });

    test.each`
        trustLevel | named
        ${'full'}  | ${'config'}
        ${'low'}   | ${'config'}
        ${'full'}  | ${'CSPELL_CONFIG_PATH'}
        ${'low'}   | ${'CSPELL_CONFIG_PATH'}
        ${'low'}   | ${'CSPELL_DEFAULT_CONFIG_PATH'}
    `('$trustLevel: a config named by $named runs, with its import', async ({ trustLevel, named }) => {
        // Search no further than the fixture, so CSPELL_DEFAULT_CONFIG_PATH is used.
        const search = { configSearch: false, stopConfigSearchAt: [fixture] };
        const result = await lint('code', { ...nameConfig(named), ...search, trustLevel, reporter: ['default'] });
        expect(result.issues).toEqual(['foundword']);
        expect(result.errors).toEqual([]);
    });

    test.each`
        named
        ${'config'}
        ${'CSPELL_CONFIG_PATH'}
    `('zero: a JavaScript config named by $named is an error', async ({ named }) => {
        const result = await lint('code', { ...nameConfig(named), trustLevel: 'zero' });
        expect(result.errors).toEqual([expect.stringContaining('cspell.config.mjs')]);
    });

    test('low: only the named config runs', async () => {
        const result = await lint('code', { config: namedConfig, trustLevel: 'low', reporter: ['default'] });
        expect(result.issues).toEqual(['foundword']);
    });

    test.each`
        trustLevel | folder    | options                           | usesDefault
        ${'full'}  | ${'data'} | ${{}}                             | ${false}
        ${'low'}   | ${'data'} | ${{}}                             | ${true}
        ${'zero'}  | ${'data'} | ${{}}                             | ${true}
        ${'low'}   | ${'data'} | ${{ reporter: [silentReporter] }} | ${false}
        ${'zero'}  | ${'data'} | ${{ reporter: [silentReporter] }} | ${true}
        ${'low'}   | ${'code'} | ${{ config: namedConfig }}        | ${false}
    `('$trustLevel: reporters for $folder $options', async ({ trustLevel, folder, options, usesDefault }) => {
        const result = await lint(folder, { ...options, trustLevel });
        expect(result.usedReporter).toBe(usesDefault);
    });

    test('CSPELL_TRUST_LEVEL sets the level', async () => {
        vi.stubEnv('CSPELL_TRUST_LEVEL', 'low');
        const result = await lint('code', { trustLevel: 'full' });
        expect(result.issues).toEqual(['foundword', 'namedword']);
    });
});

describe('each command', () => {
    const file = path.join(fixture, 'code/sample.txt');
    type Options = Pick<LinterCliOptions, 'config' | 'trustLevel'>;

    /** Each result lists what the command found in the config. It is empty when the config is skipped. */
    const commands = {
        lint: async (options: Options) =>
            knownWords((await lint('code', { ...options, reporter: ['default'] })).issues),
        checkText: async (options: Options) => {
            const result = await App.checkText(file, options);
            return knownWords(result.items.filter((item) => item.isError).map((item) => item.text));
        },
        trace: async (options: Options) => {
            const results = await asyncIterableToArray(App.trace(sampleWords, options));
            return results
                .flatMap((result) => result.filter((r) => r.found && r.dictName === '[words]'))
                .map((r) => r.word);
        },
        suggestions: async (options: Options) => {
            const results = await asyncIterableToArray(App.suggestions(sampleWords, options));
            return results.filter((r) => r.suggestions.some((s) => s.word === r.word)).map((r) => r.word);
        },
        listDictionaries: async (options: Options) => {
            const results = await App.listDictionaries(options);
            return results.filter((r) => r.name === '[words]').map((r) => r.name);
        },
    };
    const names = Object.keys(commands) as (keyof typeof commands)[];

    beforeEach(() => {
        vi.spyOn(process, 'cwd').mockReturnValue(path.join(fixture, 'code'));
    });

    test.each(names)('%s: a found JavaScript config runs only at full', async (name) => {
        expect(await commands[name]({ trustLevel: 'full' })).toHaveLength(1);
        expect(await commands[name]({ trustLevel: 'low' })).toEqual([]);
    });

    test.each(names)('%s: a named JavaScript config runs at low, for each file', async (name) => {
        const options: Options = { config: namedConfig, trustLevel: 'low' };
        expect(await commands[name](options)).toHaveLength(1);
        expect(await commands[name](options)).toHaveLength(1);
    });

    test.each(names)('%s: an unknown level is an error', async (name) => {
        const trustLevel = 'high' as ConfigTrustLevel;
        await expect(commands[name]({ trustLevel })).rejects.toThrow('The trust level must be');
    });

    test.each(names.filter((name) => name !== 'lint'))('%s: `${env:NAME}` is replaced only at full', async (name) => {
        vi.stubEnv('CSPELL_TEST_DICT_DIR', path.join(fixture, 'named'));
        await expect(commands[name]({ config: envConfig, trustLevel: 'full' })).resolves.toBeDefined();
        await expect(commands[name]({ config: envConfig, trustLevel: 'low' })).rejects.toThrow('CSPELL_TEST_DICT_DIR');
    });

    test('lint: `${env:NAME}` is replaced only at full', async () => {
        vi.stubEnv('CSPELL_TEST_DICT_DIR', path.join(fixture, 'named'));
        const full = await lint('code', { config: envConfig, trustLevel: 'full' });
        expect(full.errors).toEqual([]);
        const low = await lint('code', { config: envConfig, trustLevel: 'low' });
        expect(low.errors).toEqual([expect.stringContaining('CSPELL_TEST_DICT_DIR')]);
    });
});

const sampleWords = ['foundword', 'namedword'];

function knownWords(issues: string[]): string[] {
    return sampleWords.filter((word) => !issues.includes(word));
}

async function lint(folder: string, options: LinterCliOptions) {
    const reporter = new InMemoryReporter();
    await App.lint(['sample.txt'], { root: path.join(fixture, folder), ...options }, reporter);
    return {
        issues: reporter.issues.map((issue) => issue.text).sort(),
        errors: reporter.errors.map((error) => String(error)),
        usedReporter: !!reporter.runResult,
    };
}

function nameConfig(named: string): LinterCliOptions {
    if (named === 'config') return { config: namedConfig };
    vi.stubEnv(named, namedConfig);
    return {};
}

/**
 * Make the fixtures count as files of a project. In this repo, the loader takes them as part of cspell.
 */
async function trustOnlyBundledDictionaries() {
    const loader = getDefaultConfigLoader() as unknown as {
        onReady: Promise<void>;
        cspellConfigFileReaderWriter: { setTrustedUrls: (urls: URL[]) => void };
    };
    await loader.onReady;
    loader.cspellConfigFileReaderWriter.setTrustedUrls([new URL('../../cspell-bundled-dicts/', import.meta.url)]);
}

// cspell:ignore unstub foundword namedword
