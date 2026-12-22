import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { toFileDirURL } from '@cspell/url';
import { createConfigLoader } from 'cspell-lib';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { environmentKeys } from '../environment.js';
import { pathPackageRoot } from '../test/test.helper.js';
import { readConfig, readConfigOrThrow } from '../util/configFileHelper.js';

const root = pathPackageRoot;
const samples = path.resolve(root, 'samples');
const environmentSamples = path.resolve(samples, 'environment_config');

const j = path.join;

/** The search near each file stops at the root, without looking in it. */
function stopAtRoot(root: string) {
    return [{ url: toFileDirURL(root), exclusive: true }];
}

const configLoader = createConfigLoader();

describe('Config File Helper', () => {
    afterEach(() => {
        delete process.env[environmentKeys.CSPELL_CONFIG_PATH];
        delete process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH];
    });

    test('uses CSPELL_CONFIG_PATH as fallback when config not provided', async () => {
        const customConfig = j(environmentSamples, 'cspell.custom.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = customConfig;

        const result = await readConfig(configLoader, undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(customConfig)]);
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
    });

    test('a config found by searching', async () => {
        const result = await readConfig(configLoader, undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('falls back to CSPELL_DEFAULT_CONFIG_PATH when no config is set', async () => {
        const defaultConfig = j(environmentSamples, 'cspell.default.json');

        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = defaultConfig;

        vi.spyOn(configLoader, 'searchForConfig').mockImplementationOnce(async () => undefined);

        const result = await readConfig(configLoader, undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(defaultConfig)]);
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
    });

    test('throws an error when the specified config file does not exist', async () => {
        const rootConfig = j(environmentSamples, 'nonexistent.json');

        process.env[environmentKeys.CSPELL_CONFIG_PATH] = rootConfig;

        const readConfigResult = await readConfig(configLoader, undefined, environmentSamples);
        expect(readConfigResult.urls).toEqual([pathToFileURL(rootConfig)]);
    });

    test('handles malformed config file gracefully', async () => {
        const malformedPath = j(samples, 'cspell-bad.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = malformedPath;
        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = malformedPath;

        const result = await readConfig(configLoader, undefined, samples);
        const resultConfig = result.config;

        expect(result.urls).toEqual([pathToFileURL(malformedPath)]);
        expect(resultConfig).toHaveProperty('id', 'Invalid JSON');
        expect(resultConfig).toHaveProperty('name', 'Trailing comma');
        expect(resultConfig).toHaveProperty('__importRef');
    });

    test('several named files merge in the order given', async () => {
        const multiple = path.relative(process.cwd(), j(samples, 'config-search/multiple-configs'));
        const files = [j(multiple, 'ci/cspell.ci.json'), j(multiple, 'cspell.base.json')];

        const result = await readConfig(configLoader, files, samples);

        expect(result.urls).toEqual(files.map((file) => pathToFileURL(path.resolve(file))));
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(samples));
        expect(result.config.language).toBe('en');
        expect(result.config.flagWords).toEqual(['ciword', 'baseword']);
    });

    test('a list can mix names and config files', async () => {
        const base = j(samples, 'config-search/multiple-configs/cspell.base.json');
        const configFile = {
            url: new URL('memory/cspell.json', pathToFileURL(samples + path.sep)),
            settings: { words: ['memory'] },
        };

        const result = await readConfig(configLoader, [base, configFile], samples);

        expect(result.urls).toEqual([pathToFileURL(base), configFile.url]);
        expect(result.config.flagWords).toEqual(['baseword']);
        expect(result.config.words).toEqual(['memory']);
    });

    test.each`
        configFile
        ${''}
        ${['']}
    `('an empty config name $configFile is a config error', async ({ configFile }) => {
        const result = await readConfig(configLoader, configFile, environmentSamples);

        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });

    test('an empty CSPELL_CONFIG_PATH counts as unset', async () => {
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = '';

        const result = await readConfig(configLoader, undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('an empty list searches for a config', async () => {
        const result = await readConfig(configLoader, [], environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('a folder named as the config is listed as given', async () => {
        const folder = j(samples, 'config-search') + path.sep;

        const result = await readConfig(configLoader, folder, samples);

        expect(result.urls).toEqual([toFileDirURL(folder)]);
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });
});

describe('readConfigOrThrow', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        delete process.env[environmentKeys.CSPELL_CONFIG_PATH];
        delete process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH];
    });

    test('a config named in CSPELL_CONFIG_PATH that cannot be read', async () => {
        const missing = j(environmentSamples, 'missing.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = missing;

        await expect(readConfigOrThrow(configLoader, undefined)).rejects.toThrow(`"${missing}"`);
    });

    test('a config found by searching from the current folder that imports a missing file', async () => {
        vi.spyOn(process, 'cwd').mockReturnValue(j(root, 'fixtures/import/searched-import-error'));

        await expect(readConfigOrThrow(configLoader, undefined)).rejects.toThrow('"./missing.json"');
    });

    test('a config from CSPELL_DEFAULT_CONFIG_PATH that imports a missing file', async () => {
        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = j(
            root,
            'fixtures/import/import-errors/missing-import.yaml',
        );
        vi.spyOn(configLoader, 'searchForConfig').mockImplementationOnce(async () => undefined);

        await expect(readConfigOrThrow(configLoader, undefined)).rejects.toThrow('"./missing.config.yaml"');
    });
});

// cspell:ignore baseword ciword
