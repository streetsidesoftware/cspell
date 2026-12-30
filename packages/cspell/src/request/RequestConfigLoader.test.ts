import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { toFileDirURL } from '@cspell/url';
import type { IConfigLoader } from 'cspell-lib';
import { createConfigLoader, getDefaultConfigLoader } from 'cspell-lib';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { environmentKeys } from '../environment.js';
import type { BaseOptions } from '../options.js';
import { pathPackageRoot, pathSamples } from '../test/test.helper.js';
import { createRequestConfigLoader, RequestConfigLoader } from './RequestConfigLoader.js';
import type { RequestContext } from './RequestContext.js';

const j = path.join;

const root = pathPackageRoot;
const samples = path.resolve(pathSamples);
const environmentSamples = j(samples, 'environment_config');
const rootUrl = toFileDirURL(environmentSamples);

const context: RequestContext = {
    rootHref: rootUrl.href,
    isRootSpecified: true,
    legacyGlobBehavior: undefined,
    envSubstitution: undefined,
    trustLevel: 'full',
};

describe('RequestConfigLoader', () => {
    test('each request has its own cspell-lib loader', () => {
        using a = createRequestConfigLoader(context);
        using b = createRequestConfigLoader(context);
        const loaderA = a.getConfigLoadingOptions({ config: {}, urls: [], isSpecified: false }).configLoader;
        const loaderB = b.getConfigLoadingOptions({ config: {}, urls: [], isSpecified: false }).configLoader;
        expect(loaderA).toBeDefined();
        expect(loaderA).not.toBe(loaderB);
        expect(loaderA).not.toBe(getDefaultConfigLoader());
    });

    test('loads the config and gives the options for the documents', async () => {
        using loader = createRequestConfigLoader(context);
        const configInfo = await loader.loadConfig(path.join(pathSamples, 'environment_config/cspell.custom.json'));
        expect(configInfo.urls).toEqual([
            pathToFileURL(path.join(pathSamples, 'environment_config/cspell.custom.json')),
        ]);
        expect(loader.getConfigLoadingOptions(configInfo)).toEqual({
            configLoader: expect.any(Object),
            root: rootUrl,
            stopConfigSearchAt: [{ url: rootUrl, exclusive: true }],
        });
    });

    test.each`
        loadDefaultConfiguration | expected
        ${undefined}             | ${true}
        ${true}                  | ${true}
        ${false}                 | ${false}
    `(
        'mergeWithBaseSettings loads the default configuration: $loadDefaultConfiguration',
        async ({ loadDefaultConfiguration, expected }) => {
            const libLoader: IConfigLoader = createConfigLoader();
            const getDefaultSettings = vi.spyOn(libLoader, 'getDefaultSettings');
            using loader = new RequestConfigLoader(libLoader, rootUrl, 'full');
            await loader.mergeWithBaseSettings({ loadDefaultConfiguration });
            expect(getDefaultSettings).toHaveBeenCalledExactlyOnceWith(expected);
        },
    );

    test('mergeWithBaseSettings merges the default settings, the global settings, and the config in order', async () => {
        const libLoader: IConfigLoader = createConfigLoader();
        const settings = await libLoader.getDefaultSettings(false);
        const defaults = { ...settings, language: 'en', words: ['default'] };
        const globals = { ...settings, language: 'fr', words: ['global'] };
        vi.spyOn(libLoader, 'getDefaultSettings').mockResolvedValue(defaults);
        vi.spyOn(libLoader, 'getGlobalSettingsAsync').mockResolvedValue(globals);
        using loader = new RequestConfigLoader(libLoader, rootUrl, 'full');

        const inherited = await loader.mergeWithBaseSettings({ words: ['config'] });
        expect(inherited.language).toBe('fr');
        expect(inherited.words).toEqual(['default', 'global', 'config']);

        const overridden = await loader.mergeWithBaseSettings({ language: 'de' });
        expect(overridden.language).toBe('de');
    });

    test('`using` and `dispose` dispose the cspell-lib loader', () => {
        const libLoader: IConfigLoader = createConfigLoader();
        const dispose = vi.spyOn(libLoader, 'dispose');
        {
            using _ = new RequestConfigLoader(libLoader, rootUrl, 'full');
            expect(dispose).not.toHaveBeenCalled();
        }
        expect(dispose).toHaveBeenCalledTimes(1);
        new RequestConfigLoader(libLoader, rootUrl, 'full').dispose();
        expect(dispose).toHaveBeenCalledTimes(2);
    });
});

describe('trust levels', () => {
    const specified = j(root, 'fixtures/features/trust-level/specified/cspell.config.mjs');

    test.each`
        trustLevel | config       | trusted
        ${'full'}  | ${undefined} | ${[true, true]}
        ${'full'}  | ${specified} | ${[true, true]}
        ${'low'}   | ${undefined} | ${[false, false]}
        ${'low'}   | ${specified} | ${[true, false]}
        ${'zero'}  | ${undefined} | ${[false, false]}
        ${'zero'}  | ${specified} | ${[false, false]}
    `('$trustLevel, config $config: trusted while loading and after: $trusted', async (params) => {
        const { trustLevel, config, trusted } = params;
        using loader = createRequestConfigLoader({ ...context, trustLevel });
        const { configLoader } = loader.getConfigLoadingOptions({ config: {}, urls: [], isSpecified: false });
        expect(configLoader.isTrusted).toBe(trustLevel === 'full');

        const whileLoading = new Set<boolean>();
        for (const method of ['readConfigFile', 'searchForConfig', 'mergeConfigFilesWithImports'] as const) {
            const original = configLoader[method].bind(configLoader) as (...args: unknown[]) => Promise<never>;
            vi.spyOn(configLoader, method).mockImplementation((...args: unknown[]) => {
                whileLoading.add(configLoader.isTrusted);
                return original(...args);
            });
        }
        const info = await loader.loadConfig(config);

        expect([...whileLoading, configLoader.isTrusted]).toEqual(trusted);
        expect(info.isSpecified).toBe(!!config);
    });

    test('low: the loader is untrusted after a load that fails', async () => {
        using loader = createRequestConfigLoader({ ...context, trustLevel: 'low' });
        const { configLoader } = loader.getConfigLoadingOptions({ config: {}, urls: [], isSpecified: false });
        vi.spyOn(configLoader, 'mergeConfigFilesWithImports').mockRejectedValue(new Error('failed'));
        await expect(loader.loadConfig(specified)).rejects.toThrow('failed');
        expect(configLoader.isTrusted).toBe(false);
    });
});

describe('loadConfig', () => {
    afterEach(() => {
        delete process.env[environmentKeys.CSPELL_CONFIG_PATH];
        delete process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH];
    });

    test('uses CSPELL_CONFIG_PATH as fallback when config not provided', async () => {
        const customConfig = j(environmentSamples, 'cspell.custom.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = customConfig;

        const result = await loadConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(customConfig)]);
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
    });

    test('a config found by searching', async () => {
        const result = await loadConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('falls back to CSPELL_DEFAULT_CONFIG_PATH when no config is set', async () => {
        const defaultConfig = j(environmentSamples, 'cspell.default.json');

        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = defaultConfig;

        const result = await loadConfig(undefined, environmentSamples, createLoaderWithoutSearchResult());

        expect(result.urls).toEqual([pathToFileURL(defaultConfig)]);
        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
    });

    test('ignores a CSPELL_DEFAULT_CONFIG_PATH that is a malformed URL', async () => {
        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = 'https://[';

        const result = await loadConfig(undefined, environmentSamples, createLoaderWithoutSearchResult());

        expect(result).toEqual({
            config: {},
            urls: [],
            isSpecified: false,
            stopConfigSearchAt: stopAtRoot(environmentSamples),
        });
    });

    test('a config file that does not exist is a config error', async () => {
        const rootConfig = j(environmentSamples, 'nonexistent.json');

        process.env[environmentKeys.CSPELL_CONFIG_PATH] = rootConfig;

        const result = await loadConfig(undefined, environmentSamples);
        expect(result.urls).toEqual([pathToFileURL(rootConfig)]);
        expect(result.config).toHaveProperty(
            ['__importRef', 'error'],
            expect.objectContaining({ message: expect.stringContaining('Failed to read config file') }),
        );
    });

    test.each`
        configFile
        ${'https://['}
        ${'http://'}
        ${'http:'}
        ${'file://['}
        ${'stdin://['}
    `('a malformed URL $configFile is a config error', async ({ configFile }) => {
        const result = await loadConfig(configFile, environmentSamples);

        expect(result.urls).toEqual([expect.any(URL)]);
        expect(result.isSpecified).toBe(true);
        expect(result.config).toHaveProperty(
            ['__importRef', 'error', 'message'],
            `Failed to read config file: "${configFile}"\n  Invalid URL`,
        );
    });

    test('handles malformed config file gracefully', async () => {
        const malformedPath = j(samples, 'cspell-bad.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = malformedPath;
        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = malformedPath;

        const result = await loadConfig(undefined, samples);
        const resultConfig = result.config;

        expect(result.urls).toEqual([pathToFileURL(malformedPath)]);
        expect(resultConfig).toHaveProperty('id', 'Invalid JSON');
        expect(resultConfig).toHaveProperty('name', 'Trailing comma');
        expect(resultConfig).toHaveProperty('__importRef');
    });

    test('several specified files merge in order', async () => {
        const multiple = path.relative(process.cwd(), j(samples, 'config-search/multiple-configs'));
        const files = [j(multiple, 'ci/cspell.ci.json'), j(multiple, 'cspell.base.json')];

        const result = await loadConfig(files, samples);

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

        const result = await loadConfig([base, configFile], samples);

        expect(result.urls).toEqual([pathToFileURL(base), configFile.url]);
        expect(result.config.flagWords).toEqual(['baseword']);
        expect(result.config.words).toEqual(['memory']);
    });

    test.each`
        configFile
        ${''}
        ${['']}
    `('an empty config name $configFile is a config error', async ({ configFile }) => {
        const result = await loadConfig(configFile, environmentSamples);

        expect(result.stopConfigSearchAt).toEqual(stopAtRoot(environmentSamples));
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });

    test('an empty CSPELL_CONFIG_PATH counts as unset', async () => {
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = '';

        const result = await loadConfig(undefined, environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('an empty list searches for a config', async () => {
        const result = await loadConfig([], environmentSamples);

        expect(result.urls).toEqual([pathToFileURL(j(environmentSamples, 'cspell.yaml'))]);
        expect(result.stopConfigSearchAt).toBeUndefined();
    });

    test('a folder specified as the config is listed, with an error', async () => {
        const folder = j(samples, 'config-search') + path.sep;

        const result = await loadConfig(folder, samples);

        expect(result.urls).toEqual([toFileDirURL(folder)]);
        expect(result.config).toHaveProperty(['__importRef', 'error'], expect.any(Error));
    });
});

describe('loadConfigOrThrow', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        delete process.env[environmentKeys.CSPELL_CONFIG_PATH];
        delete process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH];
    });

    test('a config specified by CSPELL_CONFIG_PATH that cannot be read', async () => {
        const missing = j(environmentSamples, 'missing.json');
        process.env[environmentKeys.CSPELL_CONFIG_PATH] = missing;

        await expect(loadConfigOrThrow()).rejects.toThrow(`"${missing}"`);
    });

    test('a config found by searching from the current folder that imports a missing file', async () => {
        vi.spyOn(process, 'cwd').mockReturnValue(j(root, 'fixtures/import/searched-import-error'));

        await expect(loadConfigOrThrow()).rejects.toThrow('"./missing.json"');
    });

    test('a config from CSPELL_DEFAULT_CONFIG_PATH that imports a missing file', async () => {
        process.env[environmentKeys.CSPELL_DEFAULT_CONFIG_PATH] = j(
            root,
            'fixtures/import/import-errors/missing-import.yaml',
        );

        await expect(loadConfigOrThrow(createLoaderWithoutSearchResult())).rejects.toThrow('"./missing.config.yaml"');
    });
});

/** The search near each file stops at the root, without looking in it. */
function stopAtRoot(root: string) {
    return [{ url: toFileDirURL(root), exclusive: true }];
}

async function loadConfig(configFile: BaseOptions['config'], root: string, libLoader = createConfigLoader()) {
    using loader = new RequestConfigLoader(libLoader, toFileDirURL(root), 'full');
    return await loader.loadConfig(configFile);
}

async function loadConfigOrThrow(libLoader = createConfigLoader()) {
    using loader = new RequestConfigLoader(libLoader, toFileDirURL(process.cwd()), 'full');
    return await loader.loadConfigOrThrow(undefined);
}

function createLoaderWithoutSearchResult(): IConfigLoader {
    const libLoader = createConfigLoader();
    vi.spyOn(libLoader, 'searchForConfig').mockResolvedValue(undefined);
    return libLoader;
}

// cspell:ignore baseword ciword
