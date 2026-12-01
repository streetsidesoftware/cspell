import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { toFileDirURL } from '@cspell/url';
import { CSpellConfigFileInMemory } from 'cspell-config-lib';
import { searchForConfig } from 'cspell-lib';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { environmentKeys } from '../environment.js';
import { pathPackageRoot } from '../test/test.helper.js';
import { configForNamedFiles, readConfig } from '../util/configFileHelper.js';

const root = pathPackageRoot;
const samples = path.resolve(root, 'samples');
const environmentSamples = path.resolve(samples, 'environment_config');

const j = path.join;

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
        expect(result.foundBySearch).toBe(false);
    });

    test('a config found by searching', async () => {
        const result = await readConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.foundBySearch).toBe(true);
    });

    test('falls back to CSPELL_DEFAULT_CONFIG_PATH when no config is set', async () => {
        const defaultConfig = j(environmentSamples, 'cspell.default.json');

        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = defaultConfig;

        vi.mocked(searchForConfig).mockImplementationOnce(async () => undefined);

        const result = await readConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(defaultConfig)]);
        expect(result.foundBySearch).toBe(false);
    });

    test('throws an error when the specified config file does not exist', async () => {
        const rootConfig = j(environmentSamples, 'nonexistent.json');

        process.env[environmentKeys.CSPELL_CONFIG_PATH] = rootConfig;

        const readConfigResult = await readConfig(undefined, environmentSamples);
        expect(readConfigResult.urls).toEqual([pathToFileURL(rootConfig)]);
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

    test.each`
        files              | expected
        ${undefined}       | ${undefined}
        ${[]}              | ${undefined}
        ${['cspell.json']} | ${'cspell.json'}
    `('configForNamedFiles $files', async ({ files, expected }) => {
        await expect(configForNamedFiles(files)).resolves.toBe(expected);
    });

    test('several named files are imported by URL, in order', async () => {
        const multiple = path.relative(process.cwd(), j(samples, 'config-search/multiple-configs'));
        const files = [j(multiple, 'ci/cspell.ci.json'), j(multiple, 'cspell.base.json')];
        const urls = files.map((file) => pathToFileURL(path.resolve(file)));
        const configFile = await configForNamedFiles(files);

        expect(configFile).toBeInstanceOf(CSpellConfigFileInMemory);
        expect(configFile).toHaveProperty(
            ['settings', 'import'],
            urls.map((url) => url.href),
        );

        const result = await readConfig(configFile, undefined);

        expect(result.urls).toEqual(urls);
        expect(result.foundBySearch).toBe(false);
        expect(result.config.language).toBe('en');
        expect(result.config.flagWords).toEqual(['ciword', 'baseword']);
    });

    test('a folder named as the config is listed as given', async () => {
        const folder = j(samples, 'config-search') + path.sep;

        const result = await readConfig(folder, undefined);

        expect(result.urls).toEqual([toFileDirURL(folder)]);
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });
});

// cspell:ignore baseword ciword
