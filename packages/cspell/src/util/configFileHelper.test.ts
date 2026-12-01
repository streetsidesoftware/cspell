import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { toFileDirURL } from '@cspell/url';
import { searchForConfig } from 'cspell-lib';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { environmentKeys } from '../environment.js';
import { pathPackageRoot } from '../test/test.helper.js';
import { assertNoConfigErrors, readConfig } from '../util/configFileHelper.js';

const root = pathPackageRoot;
const samples = path.resolve(root, 'samples');
const environmentSamples = path.resolve(samples, 'environment_config');

const j = path.join;

/** The search near each file stops at the root, without looking in it. */
function stopAtRoot(root: string) {
    return [{ url: toFileDirURL(root), exclusive: true }];
}

vi.mock('cspell-lib', async (importOriginal) => {
    const cspellLib = await importOriginal<typeof import('cspell-lib')>();

    return {
        ...cspellLib,
        searchForConfig: vi.fn(cspellLib.searchForConfig),
    };
});

describe('Config File Helper', () => {
    afterEach(() => {
        delete process.env[environmentKeys.CSPELL_CONFIG_PATH];
        delete process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH];
    });

    test('uses CSPELL_CONFIG_PATH as fallback when config not provided', async () => {
        const customConfig = j(environmentSamples, 'cspell.custom.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = customConfig;

        const result = await readConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(customConfig)]);
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
    });

    test('a config found by searching', async () => {
        const result = await readConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('falls back to CSPELL_DEFAULT_CONFIG_PATH when no config is set', async () => {
        const defaultConfig = j(environmentSamples, 'cspell.default.json');

        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = defaultConfig;

        vi.mocked(searchForConfig).mockImplementationOnce(async () => undefined);

        const result = await readConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(defaultConfig)]);
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
    });

    test('throws an error when the specified config file does not exist', async () => {
        const rootConfig = j(environmentSamples, 'nonexistent.json');

        process.env[environmentKeys.CSPELL_CONFIG_PATH] = rootConfig;

        const readConfigResult = await readConfig(undefined, environmentSamples);
        expect(readConfigResult.urls).toEqual([pathToFileURL(rootConfig)]);
    });

    test('assertNoConfigErrors throws for a named config file that cannot be read', async () => {
        const configFile = j(samples, 'nonexistent.json');
        const result = await readConfig(configFile, undefined);

        expect(() => assertNoConfigErrors(result, configFile)).toThrow(
            /^Configuration Error: Failed to read config file/,
        );
    });

    test('assertNoConfigErrors throws for a config file named by the environment', async () => {
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = j(samples, 'nonexistent.json');
        const result = await readConfig(undefined, undefined);

        expect(() => assertNoConfigErrors(result, undefined)).toThrow(
            /^Configuration Error: Failed to read config file/,
        );
    });

    test('assertNoConfigErrors accepts a named config file that can be read', async () => {
        const configFile = j(environmentSamples, 'cspell.yaml');
        const result = await readConfig(configFile, undefined);

        expect(() => assertNoConfigErrors(result, configFile)).not.toThrow();
    });

    test('assertNoConfigErrors leaves a config found by searching alone, even with a broken import', async () => {
        const result = await readConfig(j(samples, 'linked/cspell-import-missing.json'), undefined);

        expect(() => assertNoConfigErrors(result, undefined)).not.toThrow();
    });

    test('handles malformed config file gracefully', async () => {
        const malformedPath = j(samples, 'cspell-bad.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = malformedPath;
        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = malformedPath;

        const result = await readConfig(undefined, samples);
        const resultConfig = result.config;

        expect(result.urls).toEqual([pathToFileURL(malformedPath)]);
        expect(resultConfig).toHaveProperty('id', 'Invalid JSON');
        expect(resultConfig).toHaveProperty('name', 'Trailing comma');
        expect(resultConfig).toHaveProperty('__importRef');
    });

    test('several named files merge in the order given', async () => {
        const multiple = path.relative(process.cwd(), j(samples, 'config-search/multiple-configs'));
        const files = [j(multiple, 'ci/cspell.ci.json'), j(multiple, 'cspell.base.json')];

        const result = await readConfig(files, undefined);

        expect(result.urls).toEqual(files.map((file) => pathToFileURL(path.resolve(file))));
        expect(result.stopConfigSearchAt).toBeUndefined();
        expect(result.config.language).toBe('en');
        expect(result.config.flagWords).toEqual(['ciword', 'baseword']);
    });

    test('a list can mix names and config files', async () => {
        const base = j(samples, 'config-search/multiple-configs/cspell.base.json');
        const configFile = {
            url: new URL('memory/cspell.json', pathToFileURL(samples + path.sep)),
            settings: { words: ['memory'] },
        };

        const result = await readConfig([base, configFile], undefined);

        expect(result.urls).toEqual([pathToFileURL(base), configFile.url]);
        expect(result.config.flagWords).toEqual(['baseword']);
        expect(result.config.words).toEqual(['memory']);
    });

    test.each`
        configFile
        ${''}
        ${['']}
    `('an empty config name $configFile is a config error', async ({ configFile }) => {
        const result = await readConfig(configFile, environmentSamples);

        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });

    test('an empty CSPELL_CONFIG_PATH counts as unset', async () => {
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = '';

        const result = await readConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('an empty list searches for a config', async () => {
        const result = await readConfig([], environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('a folder named as the config is listed as given', async () => {
        const folder = j(samples, 'config-search') + path.sep;

        const result = await readConfig(folder, undefined);

        expect(result.urls).toEqual([toFileDirURL(folder)]);
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });
});

// cspell:ignore baseword ciword
