import { promises as fsp } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspect } from 'node:util';

import type {
    CSpellSettingsWithSourceTrace,
    CSpellUserSettings,
    DictionaryDefinition,
    DictionaryDefinitionPreferred,
    ImportFileRef,
} from '@cspell/cspell-types';
import { CSpellConfigFile, CSpellConfigFileInMemory } from 'cspell-config-lib';
import { createRedirectProvider, createVirtualFS, getDefaultVirtualFs } from 'cspell-io';
import { afterEach, assert, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { URI } from 'vscode-uri';

import { createTempFolder } from '../../../../test-util/index.mjs';
import {
    pathPackageFixturesURL,
    pathPackageRoot,
    pathPackageSamples,
    pathPackageSamplesURL,
    pathRepoRoot,
    pathRepoRootURL,
    pathRepoTestFixtures,
    pathRepoTestFixturesURL,
} from '../../../../test-util/test.locations.js';
import { dispatchClearCache } from '../../../events/index.js';
import { getVirtualFS } from '../../../fileSystem.js';
import { FilePathError } from '../../../util/FilePathError.js';
import { logError, logWarning } from '../../../util/logger.js';
import { FileResolver } from '../../../util/resolveFile.js';
import { EnvSubstitution } from '../../../util/substituteEnv.js';
import {
    cwdURL,
    relativeToCwd,
    resolveFileWithURL,
    toFileDirURL,
    toFilePathOrHref,
    toFileUrl,
} from '../../../util/url.js';
import { currentSettingsFileVersion, defaultConfigFileModuleRef } from '../../constants.js';
import type { ImportFileRefWithError } from '../../CSpellSettingsServer.js';
import { extractDependencies, getSources, mergeSettings } from '../../CSpellSettingsServer.js';
import { _defaultSettings, _defaultSettingsBasis } from '../../DefaultSettings.js';
import { getDictionaryDefinitionInfo } from '../../DictionaryDefinitionInfo.js';
import { getGlobalConfig } from '../../GlobalSettings.js';
import type { CSpellSettingsInternal, DictionaryFileDefinitionInternal } from '../../internal/index.js';
import { calcDictionaryDefsToLoad, mapDictDefsToInternal } from '../../internal/index.js';
import {
    __testing__ as __configLoader_testing__,
    ConfigFileRejectedError,
    ConfigLoader,
    ConfigurationLoaderFailedToResolveError,
    createConfigLoader,
    defaultExtensionsAll,
    loadPnP,
} from './configLoader.js';
import { supportedExtensions } from './configLocations.js';
import { configToRawSettings } from './configToRawSettings.js';
import {
    clearCachedSettingsFiles,
    getCachedFileSize,
    getDefaultBundledSettingsAsync,
    getDefaultConfigLoader,
    getDefaultSettings,
    getGlobalSettingsAsync,
    loadConfig,
    readConfigFile,
    readRawSettings,
    searchForConfig,
} from './defaultConfigLoader.js';
import { extractImportErrors, extractImportRefs } from './extractImportErrors.js';
import { readSettings } from './readSettings.js';
import { readSettingsFiles } from './readSettingsFiles.js';

const { validateRawConfigVersion, resolveGlobRoot } = __configLoader_testing__;

const rootCspellLib = path.join(pathPackageRoot, '.');
const root = pathRepoRoot;
const samplesDir = pathPackageSamples;
const samplesSrc = path.join(samplesDir, 'src');
const testFixtures = pathRepoTestFixtures;

const urlIssues = new URL('issues/', pathRepoTestFixturesURL);

// `stopDir` has a config file, `projectDir` doesn't.
const stopDir = new URL('docValidator/stop-config-search/', pathPackageFixturesURL);
const projectDir = new URL('project/', stopDir);

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const sm = (s: string | RegExp) => expect.stringMatching(s);

function expectError(err: string | Error) {
    const message = typeof err === 'string' ? err : err.message;
    return expect.objectContaining({ message });
}

vi.mock('../../../util/logger');
vi.mock('../../GlobalSettings.js', { spy: true });

const mockedLogError = vi.mocked(logError);
const mockedLogWarning = vi.mocked(logWarning);

const urlSrcDir = pathToFileURL(rp('src/lib'));

describe('Validate CSpellSettingsServer', () => {
    test.each`
        filename                                              | relativeTo   | refFilename
        ${rp('cspell.config.json')}                           | ${undefined} | ${rp('cspell.config.json')}
        ${rp('cspell.config.json')}                           | ${rp('src')} | ${rp('cspell.config.json')}
        ${'@cspell/cspell-bundled-dicts/cspell-default.json'} | ${rp()}      | ${require.resolve('@cspell/cspell-bundled-dicts/cspell-default.json')}
        ${'@cspell/cspell-bundled-dicts/cspell-default.json'} | ${undefined} | ${require.resolve('@cspell/cspell-bundled-dicts/cspell-default.json')}
    `('tests readSettings $filename $relativeTo', async ({ filename, relativeTo, refFilename }) => {
        const settings = await readSettings(filename, relativeTo);
        expect(settings.__importRef?.filename).toBe(refFilename);
        expect(settings.__importRef?.error).toBeUndefined();
        expect(settings.import).toBeUndefined();
    });

    test('tests loading project cspell.json file', async () => {
        const filename = path.join(samplesDir, 'linked/cspell-missing.json');
        const settings = await readSettings(filename);
        expect(Object.keys(settings)).not.toHaveLength(0);
        expect(settings.words).toBeUndefined();
    });

    test('tests loading a cSpell.json file', async () => {
        const filename = path.join(samplesDir, 'linked/cspell-import.json');
        const settings = await readSettings(filename);
        expect(Object.keys(settings)).not.toHaveLength(0);
        expect(settings.words).toEqual(expect.arrayContaining(['import']));
    });

    test('readSettingsFiles cSpell.json', async () => {
        const filename = path.join(samplesDir, 'linked/cspell-import.json');
        const settings = await readSettingsFiles([filename]);
        expect(Object.keys(settings)).not.toHaveLength(0);
        expect(settings.words).toEqual(expect.arrayContaining(['import']));
    });

    test('tests loading a cSpell.json with multiple imports file', async () => {
        const filename = path.join(samplesDir, 'linked/cspell-imports.json');
        const settings = await readSettings(filename);
        expect(Object.keys(settings)).not.toHaveLength(0);
        expect(settings.words).toEqual(expect.arrayContaining(['import']));
        expect(settings.words).toEqual(expect.arrayContaining(['imports']));
        // cspell:word leuk
        expect(settings.words).toEqual(expect.arrayContaining(['leuk']));
    });

    test('tests loading a cSpell.json with a missing import file', async () => {
        const filename = path.join(samplesDir, 'linked/cspell-import-missing.json');
        const settings = await readSettings(filename);
        expect(settings.__importRef?.filename).toBe(path.resolve(filename));
        expect(settings.__imports?.size).toBe(2);
        const errors = extractImportErrors(settings);
        expect(errors).toHaveLength(1);
        expect(errors.map((ref) => ref.error.toString())).toContainEqual(
            expect.stringMatching('intentionally-missing-file.json'),
        );
        expect(errors.map((ref) => ref.error.toString())).toContainEqual(expect.stringMatching('Failed to resolve'));
    });

    test('a loader is set up once, when it reads its first file', async () => {
        const resolveFile = vi.spyOn(FileResolver.prototype, 'resolveFile');
        onTestFinished(() => resolveFile.mockRestore());
        const setups = () => resolveFile.mock.calls.filter(([name]) => name === defaultConfigFileModuleRef);

        const loader = createConfigLoader();
        loader.setIsTrusted(false);
        expect(resolveFile).not.toHaveBeenCalled();

        // An untrusted loader reads this JavaScript file only after the setup, which trusts the files in this repo.
        const file = await loader.readConfigFile(path.join(pathPackageSamples, 'linked/cspell.config.js'));
        expect(file).not.toBeInstanceOf(Error);
        await loader.readSettingsAsync(path.join(pathPackageSamples, 'linked/cspell-import.json'));
        expect(setups()).toHaveLength(1);
        loader.dispose();
    });

    test('the global settings are loaded when asked for', async () => {
        const mockedGetGlobalConfig = vi.mocked(getGlobalConfig);
        mockedGetGlobalConfig.mockClear();
        const loader = createConfigLoader();
        await loader.readSettingsAsync(path.join(pathPackageSamples, 'linked/cspell-import.json'));
        loader.clearCachedSettingsFiles();
        expect(mockedGetGlobalConfig).not.toHaveBeenCalled();

        await loader.getGlobalSettingsAsync();
        expect(mockedGetGlobalConfig).toHaveBeenCalledOnce();
        loader.dispose();
    });

    test('the global settings are loaded once for simultaneous requests', async () => {
        const mockedGetGlobalConfig = vi.mocked(getGlobalConfig);
        mockedGetGlobalConfig.mockClear();
        const loader = createConfigLoader();
        const [a, b] = await Promise.all([loader.getGlobalSettingsAsync(), loader.getGlobalSettingsAsync()]);
        expect(b).toBe(a);
        expect(mockedGetGlobalConfig).toHaveBeenCalledOnce();
        loader.dispose();
    });

    test('an untrusted loader applies the JSON configs that the global config imports', async () => {
        const url = pathToFileURL(path.join(pathPackageSamples, 'linked/global-config.json'));
        const file = createConfigLoader().createCSpellConfigFile(url, { import: ['./cspell-import.json'] });
        vi.mocked(getGlobalConfig).mockResolvedValueOnce(file);
        const loader = createConfigLoader();
        loader.setIsTrusted(false);
        const settings = await loader.getGlobalSettingsAsync();
        expect(extractImportErrors(settings)).toEqual([]);
        expect(settings.words).toContain('import');
        loader.dispose();
    });

    test('a loader gives the bundled default settings', async () => {
        const loader = createConfigLoader();
        const settings = await loader.getDefaultSettings();
        expect(settings.name).toBe('cspell default settings');
        expect(settings.dictionaryDefinitions?.map((def) => def.name)).toContain('typescript');
        expect(extractImportErrors(settings)).toEqual([]);
        loader.dispose();
    });

    test('a loader gives the default settings without the bundled configuration', async () => {
        const loader = createConfigLoader();
        const settings = await loader.getDefaultSettings(false);
        expect(settings).toBe(_defaultSettingsBasis);
        expect(settings.ignoreRegExpList).toEqual([]);
        loader.dispose();
    });

    test('all loaders share the bundled default settings', async () => {
        const settings = await getDefaultSettings();
        const loader = createConfigLoader();
        expect(await loader.getDefaultSettings()).toBe(settings);
        expect(await getDefaultConfigLoader().getDefaultSettings()).toBe(settings);
        expect(await getDefaultBundledSettingsAsync()).toBe(settings);

        loader.clearCachedSettingsFiles();
        expect(await loader.getDefaultSettings()).toBe(settings);
        loader.dispose();
    });

    test('the bundled default settings do not depend on the loader that is asked first', async () => {
        // New modules, so the settings aren't loaded yet.
        vi.resetModules();
        const { createConfigLoader } = await import('./configLoader.js');
        const noFiles = { readFile: () => Promise.reject(new Error('no files')) };
        const loader = createConfigLoader({ ...getVirtualFS().fs, ...noFiles }, { root: urlIssues });
        const other = createConfigLoader();

        const [a, b] = await Promise.all([loader.getDefaultSettings(), other.getDefaultSettings()]);

        expect(b).toBe(a);
        expect(extractImportErrors(a)).toEqual([]);
        const expected = await getDefaultSettings();
        expect(a.dictionaryDefinitions).toEqual(expected.dictionaryDefinitions);
        expect(a.overrides).toEqual(expected.overrides);
        loader.dispose();
        other.dispose();
    });

    test('clearing all caches keeps the bundled default settings', async () => {
        const settings = await getDefaultSettings();
        dispatchClearCache();
        expect(await getDefaultSettings()).toBe(settings);
    });

    test('a loader keeps its default settings when the shared ones are cleared', async () => {
        const loader = createConfigLoader();
        const other = createConfigLoader();
        const settings = await loader.getDefaultSettings();

        ConfigLoader.clearDefaultSettings();
        const reloaded = await other.getDefaultSettings();
        // `not.toBe` compares these large objects in depth, which takes seconds.
        expect(reloaded === settings).toBe(false);
        expect(reloaded.dictionaryDefinitions).toEqual(settings.dictionaryDefinitions);
        expect(await loader.getDefaultSettings()).toBe(settings);

        loader.clearCachedSettingsFiles();
        expect(await loader.getDefaultSettings()).toBe(reloaded);
        loader.dispose();
        other.dispose();
    });

    test('makes sure global settings is an object', async () => {
        const settings = await getGlobalSettingsAsync();
        expect(await getGlobalSettingsAsync()).toBe(settings);
        expect(Object.keys(settings)).not.toHaveLength(0);
        const merged = mergeSettings(await getDefaultBundledSettingsAsync(), await getGlobalSettingsAsync());
        expect(Object.keys(merged)).not.toHaveLength(0);
    });

    test('verify clearing the file cache works', async () => {
        await readSettings(path.join(samplesDir, 'linked/cspell-import.json'));
        expect(getCachedFileSize()).toBeGreaterThan(0);
        clearCachedSettingsFiles();
        expect(getCachedFileSize()).toBe(0);
    });

    test('getDefaultSettings keeps its settings when the cache is cleared', async () => {
        const settings = await getDefaultSettings();
        clearCachedSettingsFiles();
        expect(await getDefaultSettings()).toBe(settings);
        expect(await getDefaultBundledSettingsAsync()).toBe(settings);
    });

    test('the loaded defaults contain expected settings', async () => {
        const settings = await getDefaultBundledSettingsAsync();
        const sources = getSources(settings);
        const sourceNames = sources.map((s) => s.name || '?');
        expect(sourceNames).toEqual(expect.arrayContaining([_defaultSettings.name]));
    });

    test('loading circular imports (readSettings)', async () => {
        const configFile = path.join(samplesDir, 'linked/cspell.circularA.json');
        const config = await readSettings(configFile);
        expect(config?.ignorePaths).toEqual(
            expect.arrayContaining([
                {
                    glob: 'node_modules',
                    root: path.dirname(configFile),
                    source: configFile,
                },
            ]),
        );
        const errors = extractImportErrors(config);
        expect(errors).toEqual([]);

        const sources = getSources(config);
        // circular includes a copy of the origin.
        expect(sources.length).toBe(3);
    });
});

describe('Validate CSpellSettingsServer loadConfig', () => {
    beforeEach(() => {
        clearCachedSettingsFiles();
    });

    test('loading circular imports (loadConfig)', async () => {
        const configFile = path.join(samplesDir, 'linked/cspell.circularA.json');
        const config = await loadConfig(configFile);
        expect(config?.ignorePaths).toEqual(
            expect.arrayContaining([
                {
                    glob: 'node_modules',
                    root: path.dirname(configFile),
                    source: configFile,
                },
            ]),
        );
        const errors = extractImportErrors(config);
        expect(errors).toEqual([]);

        const sources = getSources(config);
        // sources include the origin twice.
        expect(sources.length).toBe(3);
        const sourceMap = new Map(sources.map((s) => [s.__importRef?.filename, s]));
        expect(sourceMap.size).toBe(2);
    });

    test('loading circular imports (loadConfigSync)', async () => {
        const configFile = path.join(samplesDir, 'linked/cspell.circularA.json');
        const config = await loadConfig(configFile);
        expect(config?.ignorePaths).toEqual(
            expect.arrayContaining([
                {
                    glob: 'node_modules',
                    root: path.dirname(configFile),
                    source: configFile,
                },
            ]),
        );
        const errors = extractImportErrors(config);
        expect(errors).toEqual([]);

        const sources = getSources(config);
        // console.warn('sources %o', sources);
        expect(sources.length).toBe(3);
    });
});

describe('Validate Glob resolution', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('normalized settings', () => {
        expect(sampleSettings).not.toEqual(sampleSettingsV1);
        expect(sampleSettings.globRoot).not.toEqual(sampleSettingsV1.globRoot);
        expect(sampleSettings.globRoot).toBe(path.dirname(srcSampleSettingsFilename));
        expect(sampleSettingsV1.globRoot).toEqual('${cwd}');
        expect(sampleSettings.ignorePaths).toEqual(
            expect.arrayContaining([
                { glob: 'node_modules', root: sampleSettings.globRoot, source: srcSampleSettingsFilename },
            ]),
        );
        expect(sampleSettingsV1.ignorePaths).toEqual(
            expect.arrayContaining([
                { glob: 'node_modules', root: sampleSettingsV1.globRoot, source: srcSampleSettingsFilename },
            ]),
        );
    });

    test('a root specified in the context', async () => {
        const loader = createConfigLoader(undefined, { root: pathToFileURL(rp('samples/')) });
        const settingsV = await loader.mergeConfigFileWithImports(cf(srcSampleSettingsFilename, rawSampleSettings), {});
        const settingsV1 = await loader.mergeConfigFileWithImports(
            cf(srcSampleSettingsFilename, rawSampleSettingsV1),
            {},
        );

        expect(settingsV.version).toEqual(currentSettingsFileVersion);
        expect(settingsV1).toEqual(oc({ version: '0.1' }));
        // The glob matcher resolves `${root}` when files are matched.
        expect(settingsV.globRoot).toBe('${root}');
        expect(settingsV1.globRoot).toBe('${root}');
        expect(settingsV.ignorePaths).toEqual(
            expect.arrayContaining([{ glob: 'node_modules', root: '${root}', source: srcSampleSettingsFilename }]),
        );

        delete settingsV1.version;
        delete settingsV.version;
        expect(settingsV1).toEqual(settingsV);
    });

    test('a root specified in the context with legacyGlobBehavior disabled', async () => {
        const root = pathToFileURL(rp('samples/'));
        const loader = createConfigLoader(undefined, { root, legacyGlobBehavior: false });
        const settingsV = await loader.mergeConfigFileWithImports(cf(srcSampleSettingsFilename, rawSampleSettings), {});
        const settingsV1 = await loader.mergeConfigFileWithImports(
            cf(srcSampleSettingsFilename, rawSampleSettingsV1),
            {},
        );

        expect(settingsV).toEqual(sampleSettings);
        expect(settingsV1.globRoot).toBe('${root}');
    });

    test('CSPELL_GLOB_ROOT is not read', async () => {
        vi.stubEnv('CSPELL_GLOB_ROOT', rp('samples'));
        const loader = createConfigLoader();
        const settingsV = await loader.mergeConfigFileWithImports(cf(srcSampleSettingsFilename, rawSampleSettings), {});
        const settingsV1 = await loader.mergeConfigFileWithImports(
            cf(srcSampleSettingsFilename, rawSampleSettingsV1),
            {},
        );

        expect(settingsV).toEqual(sampleSettings);
        expect(settingsV1).toEqual(sampleSettingsV1);
    });

    test('globs with relative globRoot', async () => {
        const configFilename = path.resolve(samplesDir, 'cspell.relative-glob-root.json');
        const configDir = path.dirname(configFilename);
        const config = await loadConfig(configFilename);

        expect(config).toEqual(
            oc({
                ignorePaths: expect.arrayContaining([
                    {
                        glob: 'node_modules',
                        root: path.resolve(configDir, '../../..'),
                        source: configFilename,
                    },
                ]),
            }),
        );
    });

    test.each`
        from
        ${rp('src/lib')}
        ${undefined}
    `('globs from config file (search) $from', async ({ from }) => {
        const config = await searchForConfig(from);
        expect(config?.ignorePaths).toEqual(
            expect.arrayContaining([
                {
                    glob: 'node_modules/**',
                    root: rootCspellLib,
                    source: path.join(rootCspellLib, 'cspell.config.json'),
                },
            ]),
        );
    });

    test('globs from config file (readSettings)', async () => {
        const configFile = path.join(rootCspellLib, 'cspell.config.json');
        const config = await readSettings(configFile);
        expect(config?.ignorePaths).toEqual(
            expect.arrayContaining([
                {
                    glob: 'node_modules/**',
                    root: rootCspellLib,
                    source: configFile,
                },
            ]),
        );
    });

    test.each`
        settings                                                          | file                      | expected
        ${{}}                                                             | ${rSrcLib('cspell.json')} | ${oc({ name: 'lib/cspell.json' })}
        ${{ gitignoreRoot: '.' }}                                         | ${rSrcLib('cspell.json')} | ${oc({ name: 'lib/cspell.json', gitignoreRoot: [rSrcLib('.') + path.sep] })}
        ${{ gitignoreRoot: '..' }}                                        | ${rSrcLib('cspell.json')} | ${oc({ gitignoreRoot: [rSrcLib('..') + path.sep] })}
        ${{ gitignoreRoot: ['.', '..'] }}                                 | ${rSrcLib('cspell.json')} | ${oc({ gitignoreRoot: [rSrcLib('.') + path.sep, rSrcLib('..') + path.sep] })}
        ${{ reporters: [rel(rSample('reporter.cjs'), rSrcLib())] }}       | ${rSrcLib('cspell.json')} | ${oc({ reporters: [rSample('reporter.cjs')] })}
        ${{ reporters: [[rel(rSample('reporter.cjs'), rSrcLib())]] }}     | ${rSrcLib('cspell.json')} | ${oc({ reporters: [[rSample('reporter.cjs')]] })}
        ${{ reporters: [[rel(rSample('reporter.cjs'), rSrcLib()), {}]] }} | ${rSrcLib('cspell.json')} | ${oc({ reporters: [[rSample('reporter.cjs'), {}]] })}
    `('normalizeSettings $settings', async ({ settings, file, expected }) => {
        expect(await cc(settings, file)).toEqual(expected);
    });

    test.each`
        settings                                                                 | file                      | expected
        ${{ reporters: ['./reporter.js'] }}                                      | ${rSrcLib('cspell.json')} | ${'Not found: "./reporter.js"'}
        ${{ reporters: [{}] }}                                                   | ${rSrcLib('cspell.json')} | ${'Invalid Reporter'}
        ${{ reporters: [[{}]] }}                                                 | ${rSrcLib('cspell.json')} | ${'Invalid Reporter'}
        ${{ dictionaryDefinitions: [{ name: 'd', path: 'http://[bad/d.txt' }] }} | ${rSrcLib('cspell.json')} | ${'Invalid URL'}
    `('normalizeSettings with Error $settings', async ({ settings, file, expected }) => {
        const config = await cc(settings, file);
        const message = `Failed to load "${relativeToCwd(toFileUrl(file))}":\n- ${expected}`;
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(message) })]);
    });
});

describe('Validate search/load config files', () => {
    beforeEach(() => {
        mockedLogError.mockClear();
        mockedLogWarning.mockClear();
        clearCachedSettingsFiles();
    });

    afterEach(() => {
        clearCachedSettingsFiles();
    });

    function resolveError(filename: string, relativeTo = cwdURL()): ImportFileRefWithError {
        return {
            filename,
            error: new ConfigurationLoaderFailedToResolveError(filename, relativeTo),
        };
    }

    function readErrorFailedToResolve(filename: string): ImportFileRefWithError {
        return readError(filename, `Failed to resolve configuration file: "${filename}" referenced from "./"`);
    }

    function readError(filename: string, cause?: Error | string): ImportFileRefWithError {
        let msg = `Failed to read config file: "${filename}"`;
        if (cause) {
            msg += `\n  ${cause.toString()}`;
        }
        return {
            filename,
            error: new Error(msg),
        };
    }

    interface TestSearchFrom {
        dir: string;
        expectedConfig: CSpellSettingsWithSourceTrace;
        expectedImportErrors: string[];
    }

    test.each`
        dir                         | expectedConfig                                                                    | expectedImportErrors
        ${samplesSrc}               | ${cfg(s('.cspell.json'))}                                                         | ${[]}
        ${s('bug-fixes/bug345.ts')} | ${cfg(s('bug-fixes/cspell.json'))}                                                | ${[]}
        ${s('linked/README.md')}    | ${cfg(s('linked/cspell.config.js'))}                                              | ${[]}
        ${s('linked')}              | ${cfg(s('linked/cspell.config.js'))}                                              | ${[]}
        ${s('dot-config/src/')}     | ${cfg(s('dot-config/.config/cspell.config.yaml'), { name: 'Nested in .config' })} | ${[]}
        ${s('yaml-config/')}        | ${cfg(s('yaml-config/cspell.yaml'), { id: 'Yaml Example Config' })}               | ${['cspell-imports.json']}
    `('Search from $dir', async ({ dir, expectedConfig, expectedImportErrors }: TestSearchFrom) => {
        const searchResult = await searchForConfig(dir);
        expect(searchResult).toEqual(expect.objectContaining(expectedConfig));
        if (searchResult?.__importRef) {
            const loadResult = await loadConfig(searchResult.__importRef?.filename);

            expect(loadResult).toEqual(searchResult);
        }
        const errors = extractImportErrors(searchResult || {});
        expect(errors).toHaveLength(expectedImportErrors.length);
        expect(errors).toEqual(
            expect.arrayContaining(
                expectedImportErrors.map((filename) =>
                    expect.objectContaining({ filename: expect.stringContaining(filename) }),
                ),
            ),
        );
    });

    test.each`
        desc                                 | stopSearchAt                                                      | expected
        ${'no stop'}                         | ${undefined}                                                      | ${true}
        ${'an inclusive URL'}                | ${stopDir}                                                        | ${true}
        ${'an inclusive location'}           | ${{ url: stopDir }}                                               | ${true}
        ${'an exclusive location'}           | ${{ url: stopDir, exclusive: true }}                              | ${false}
        ${'an exclusive location in a list'} | ${[{ url: stopDir, exclusive: true }]}                            | ${false}
        ${'a mixed list'}                    | ${[fileURLToPath(stopDir), { url: projectDir, exclusive: true }]} | ${false}
    `('searchForConfig stops at $desc', async ({ stopSearchAt, expected }) => {
        const found = await searchForConfig(projectDir, { stopSearchAt });
        expect(!!found).toBe(expected);
    });

    test('that a config is merged once for equal options', async () => {
        const stopSearchAt = [stopDir];
        const search = () => searchForConfig(projectDir, { stopSearchAt, usePnP: false, pnpFiles: ['.pnp.js'] });
        const first = await search();
        expect(first).toBeDefined();
        expect(await search()).toBe(first);
    });

    test('that a stop list changed by the caller is read again with new options', async () => {
        const stopSearchAt = [projectDir];
        expect(await searchForConfig(projectDir, { stopSearchAt })).toBeUndefined();
        stopSearchAt[0] = stopDir;
        expect(await searchForConfig(projectDir, { stopSearchAt })).toBeDefined();
    });

    test('that options changed by the caller do not match an earlier merge', async () => {
        const options = { usePnP: false };
        const first = await searchForConfig(stopDir, options);
        options.usePnP = true;
        expect(await searchForConfig(stopDir, { usePnP: true })).not.toBe(first);
    });

    test('that a `pnpFiles` list changed by the caller does not match an earlier merge', async () => {
        const pnpFiles = ['a.pnp.cjs'];
        const first = await searchForConfig(stopDir, { usePnP: false, pnpFiles });
        pnpFiles[0] = 'b.pnp.cjs';
        expect(await searchForConfig(stopDir, { usePnP: false, pnpFiles })).not.toBe(first);
    });

    test('that clearing the cache clears the stops found for a search', async () => {
        const testDir = await createTempFolder(import.meta.url);
        try {
            await fsp.writeFile(path.join(testDir, 'cspell.json'), JSON.stringify({ words: ['root'] }));
            const sub = path.join(testDir, 'sub');
            const searchFrom = toFileDirURL(path.join(sub, 'deep'));
            // Without a trailing slash, `sub` is taken as a directory only if it is one.
            const options = { stopSearchAt: sub };

            expect((await searchForConfig(searchFrom, options))?.words).toEqual(['root']);

            await fsp.mkdir(sub);
            clearCachedSettingsFiles();
            expect(await searchForConfig(searchFrom, options)).toBeUndefined();
        } finally {
            await fsp.rm(testDir, { recursive: true, force: true });
        }
    });

    test.each`
        dir                                | expectedConfig
        ${pathToFileURL(samplesSrc + '/')} | ${toFileUrl(s('.cspell.json'))}
        ${sURL('bug-fixes/bug345.ts')}     | ${toFileUrl(s('bug-fixes/cspell.json'))}
        ${sURL('linked/')}                 | ${toFileUrl(s('linked/cspell.config.js'))}
        ${sURL('yaml-config/')}            | ${toFileUrl(s('yaml-config/cspell.yaml'))}
    `('Search from $dir', async ({ dir, expectedConfig }) => {
        const loader = getDefaultConfigLoader();
        const searchResult = await loader.searchForConfigFile(toFileUrl(dir));
        expect(searchResult?.url.href).toEqual(expectedConfig.href);
    });

    test.each`
        dir                                                   | expectedImports
        ${new URL('issue-5034/.cspell.json', urlIssues).href} | ${[oc({ filename: sm(/cspell-ext.json/) }), oc({ filename: sm(/.cspell.json/) })]}
    `('Search and merge from $dir', async ({ dir, expectedImports }) => {
        const loader = getDefaultConfigLoader();
        const url = toFileUrl(dir);
        const searchResult = await loader.searchForConfigFile(url);
        assert(searchResult);
        expect(searchResult.url.href).toEqual(url.href);
        const settings = await loader.mergeConfigFileWithImports(searchResult);
        expect(settings?.__importRef?.filename).toEqual(fileURLToPath(url));
        expect(extractImportRefs(settings)).toEqual(expectedImports);
    });

    test.each`
        dir                                     | expectedConfig                                                      | expectedImportErrors
        ${pathToFileURL(samplesSrc + '/').href} | ${cfg(s('.cspell.json'))}                                           | ${[]}
        ${sURL('bug-fixes/bug345.ts').href}     | ${cfg(s('bug-fixes/cspell.json'))}                                  | ${[]}
        ${sURL('linked/file.txt').href}         | ${cfg(s('linked/cspell.config.js'))}                                | ${[]}
        ${sURL('yaml-config/README.md').href}   | ${cfg(s('yaml-config/cspell.yaml'), { id: 'Yaml Example Config' })} | ${['cspell-imports.json']}
    `('Search check from $dir', async ({ dir, expectedConfig, expectedImportErrors }: TestSearchFrom) => {
        const searchResult = await searchForConfig(toFileUrl(dir));
        expect(searchResult?.__importRef).toEqual(expect.objectContaining(expectedConfig.__importRef));
        // expect(searchResult).toEqual(expect.objectContaining(expectedConfig));
        const errors = extractImportErrors(searchResult || {});
        expect(errors).toHaveLength(expectedImportErrors.length);
        expect(errors).toEqual(
            expect.arrayContaining(
                expectedImportErrors.map((filename) =>
                    expect.objectContaining({ filename: expect.stringContaining(filename) }),
                ),
            ),
        );
    });

    interface TestLoadConfig {
        file: string;
        expectedConfig: CSpellSettingsWithSourceTrace;
    }

    test.each`
        file                                          | expectedConfig
        ${samplesSrc}                                 | ${cfg(resolveError(samplesSrc))}
        ${s('bug-fixes')}                             | ${cfg(resolveError(s('bug-fixes')))}
        ${s('linked/cspell.config.js')}               | ${cfg(s('linked/cspell.config.js'))}
        ${s('dot-config/.config/cspell.config.yaml')} | ${cfg(s('dot-config/.config/cspell.config.yaml'), { name: 'Nested in .config', globRoot: s('dot-config') })}
        ${s('js-config/cspell.config.js')}            | ${cfg(s('js-config/cspell.config.js'))}
    `('Load from $file', async ({ file, expectedConfig }: TestLoadConfig) => {
        const searchResult = await loadConfig(file);
        expect(searchResult).toEqual(oc(expectedConfig));
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test.each`
        file                                  | expectedConfig
        ${s('linked/cspell.config.js')}       | ${cf(s('linked/cspell.config.js'), { description: 'cspell.config.js file in samples/linked', import: ['./cspell-imports.json'] })}
        ${s('js-config/cspell.config.js')}    | ${cf(s('js-config/cspell.config.js'), { description: 'cspell.config.js file in samples/js-config' })}
        ${s('js-config/cspell-no-export.js')} | ${cf(s('js-config/cspell-no-export.js'), {})}
    `('readConfigFile from $file', async ({ file, expectedConfig }) => {
        const searchResult = await readConfigFile(file);
        expect(searchResult.url).toEqual(oc(expectedConfig.url));
        expect(searchResult.settings).toEqual(oc(expectedConfig.settings));
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test.each`
        file                                  | expectedConfig
        ${s('linked/cspell.config.js')}       | ${cf(s('linked/cspell.config.js'), { description: 'cspell.config.js file in samples/linked', import: ['./cspell-imports.json'] })}
        ${s('js-config/cspell.config.js')}    | ${cf(s('js-config/cspell.config.js'), { description: 'cspell.config.js file in samples/js-config' })}
        ${s('js-config/cspell-no-export.js')} | ${cf(s('js-config/cspell-no-export.js'), {})}
    `('ReadRawSettings from $file', async ({ file, expectedConfig }) => {
        const searchResult = await readRawSettings(file);
        expect(searchResult.__importRef?.filename).toEqual(toFilePathOrHref(expectedConfig.url));
        expect(searchResult).toEqual(oc(expectedConfig.settings));
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test.each`
        file                            | expectedConfig
        ${samplesSrc}                   | ${expectError(readErrorFailedToResolve(samplesSrc).error)}
        ${s('bug-fixes')}               | ${expectError(readErrorFailedToResolve(s('bug-fixes')).error)}
        ${s('js-config/cspell-bad.js')} | ${expectError(readError(s('js-config/cspell-bad.js'), 'notDefined is not defined').error)}
    `('readConfigFile with error $file', async ({ file, expectedConfig }: TestLoadConfig) => {
        await expect(readConfigFile(file)).rejects.toEqual(expectedConfig);
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test.each`
        file                            | expectedConfig
        ${samplesSrc}                   | ${readErrorFailedToResolve(samplesSrc).error}
        ${s('bug-fixes')}               | ${readErrorFailedToResolve(s('bug-fixes')).error}
        ${s('js-config/cspell-bad.js')} | ${readError(s('js-config/cspell-bad.js'), 'notDefined is not defined').error}
    `('ReadRawSettings with error $file', async ({ file, expectedConfig }) => {
        const result = await readRawSettings(file);
        expect(result).toEqual(oc({ __importRef: oc({ error: expectError(expectedConfig) }) }));
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    /*
    test.each`
        file                                          | relativeTo   | expectedConfig
        ${'streetsidesoftware/cspell/main/cspell.test.base.json'} | ${'https://raw.githubusercontent.com/'} | ${oc(cf('https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.test.base.json', oc({ name: 'Base Test Config' })))}
    */

    test.each`
        file                                          | relativeTo   | expectedConfig
        ${samplesSrc}                                 | ${undefined} | ${expectError(readErrorFailedToResolve(samplesSrc).error)}
        ${s('bug-fixes')}                             | ${undefined} | ${expectError(readErrorFailedToResolve(s('bug-fixes')).error)}
        ${s('bug-fixes/not-found/cspell.json')}       | ${undefined} | ${expectError(readErrorFailedToResolve(s('bug-fixes/not-found/cspell.json')).error)}
        ${s('dot-config/.config/cspell.config.yaml')} | ${undefined} | ${oc(cf(s('dot-config/.config/cspell.config.yaml'), oc({ name: 'Nested in .config' })))}
        ${rp('cspell.config.json')}                   | ${undefined} | ${oc(cf(rp('cspell.config.json'), oc({ id: 'cspell-package-config' })))}
        ${s('linked/cspell.config.js')}               | ${undefined} | ${cf(s('linked/cspell.config.js'), oc({ description: 'cspell.config.js file in samples/linked' }))}
        ${s('js-config/cspell.config.js')}            | ${undefined} | ${cf(s('js-config/cspell.config.js'), oc({ description: 'cspell.config.js file in samples/js-config' }))}
        ${s('esm-config/cspell.config.js')}           | ${undefined} | ${cf(s('esm-config/cspell.config.js'), oc({ description: 'cspell.config.js file in samples/esm-config' }))}
        ${s('esm-config/cspell.config.cjs')}          | ${undefined} | ${cf(s('esm-config/cspell.config.cjs'), oc({ description: 'cspell.config.cjs file in samples/esm-config' }))}
        ${s('esm-config/cspell.config.mjs')}          | ${undefined} | ${cf(s('esm-config/cspell.config.mjs'), oc({ description: 'cspell.config.mjs file in samples/esm-config' }))}
    `('readConfigFile $file $relativeTo', async ({ file, relativeTo, expectedConfig }) => {
        const loader = getDefaultConfigLoader();
        const cfg = await loader.readConfigFile(file, relativeTo);
        expect(cfg).toEqual(expectedConfig);
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test('readConfigFile cached', async () => {
        const loader = getDefaultConfigLoader();
        const filename = rp('cspell.config.json');
        const cfg = await loader.readConfigFile(filename);
        const cfg2 = await loader.readConfigFile(filename);
        expect(cfg2).toBe(cfg);
        loader.clearCachedSettingsFiles();
        const cfg3 = await loader.readConfigFile(filename);
        expect(cfg3).not.toBe(cfg);
    });

    test('readConfigFile names a URL without its user name, password, query or fragment', async () => {
        const loader = createConfigLoader();
        const url = 'https://user:token@example.invalid/cspell.json?key=abc#part';
        const result = await loader.readConfigFile(url);
        assert(result instanceof Error);
        const text = `${result.message}\n${String(result.cause)}`;
        expect(result.message).toContain('Failed to read config file: "https://example.invalid/cspell.json"');
        expect(text).not.toContain('token');
        expect(text).not.toContain('key=abc');
    });

    test('readConfigFile pending', async () => {
        const loader = getDefaultConfigLoader();
        const filename = rp('cspell.config.json');
        const pCfg = loader.readConfigFile(filename);
        const pCfg2 = loader.readConfigFile(filename);
        expect(pCfg2).not.toBe(pCfg);
        const cfg = await pCfg;
        const cfg2 = await pCfg2;
        expect(cfg2).toBe(cfg);
    });

    test.each`
        file                                                   | expectedConfig
        ${path.join(testFixtures, 'issues/issue-1729/a.yaml')} | ${oc({ version: 0.2 })}
        ${path.join(testFixtures, 'issues/issue-1729/b.yaml')} | ${oc({ version: 0.2, language: 'en' })}
    `('readConfigFile from $file', async ({ file, expectedConfig }: TestLoadConfig) => {
        const searchResult = await readConfigFile(file);
        expect(searchResult.settings).toEqual(expectedConfig);
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        // version validation will log an error - this has been disabled for the moment. The detection will move to a "doctor" mode.
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test.each`
        file                                                   | expectedConfig
        ${path.join(testFixtures, 'issues/issue-1729/a.yaml')} | ${oc({ version: '0.2' })}
        ${path.join(testFixtures, 'issues/issue-1729/b.yaml')} | ${oc({ version: '0.2', language: 'en' })}
    `('ReadRawSettings from $file', async ({ file, expectedConfig }: TestLoadConfig) => {
        const searchResult = await readRawSettings(file);
        expect(searchResult).toEqual(expectedConfig);
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        // version validation will log an error - this has been disabled for the moment.
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test('loadPnP', async () => {
        await expect(loadPnP({}, urlSrcDir)).resolves.toBeUndefined();
        // Look for a pnp file from the current location, but it won't be found.
        await expect(loadPnP({ usePnP: true }, urlSrcDir)).resolves.toBeUndefined();
    });

    // Needs the Yarn test projects to be installed first: `pnpm run setup-yarn`, which needs Corepack.
    test.runIf(process.env['CSPELL_TEST_YARN'])('config needing PnP', async () => {
        const uriTestPackages = path.join(root, 'test-packages/yarn');
        const uriYarn2TestMedCspell = path.join(uriTestPackages, 'yarn2/test-yarn-med/cspell.json');
        const result = await loadConfig(uriYarn2TestMedCspell, {});
        expect(result.dictionaries).toEqual(['medical terms']);
    });

    test.each`
        config
        ${{ version: '0.2' }}
        ${{}}
        ${{ version: undefined }}
    `('validateRawConfigVersion valid $config', ({ config }) => {
        validateRawConfigVersion(cf('filename', config));
        expect(mockedLogWarning).toHaveBeenCalledTimes(0);
        expect(mockedLogError).toHaveBeenCalledTimes(0);
    });

    test.each`
        config                  | mocked              | expected
        ${{ version: 'hello' }} | ${mockedLogError}   | ${`Unsupported config file version: "hello"\n  File: "${path.resolve('filename')}"`}
        ${{ version: '0.1' }}   | ${mockedLogWarning} | ${`Legacy config file version found: "0.1", upgrade to "0.2"\n  File: "${path.resolve('filename')}"`}
        ${{ version: '0.3' }}   | ${mockedLogWarning} | ${`Newer config file version found: "0.3". Supported version is "0.2"\n  File: "${path.resolve('filename')}"`}
        ${{ version: 0.2 }}     | ${mockedLogError}   | ${`Unsupported config file version: "0.2", string expected\n  File: "${path.resolve('filename')}"`}
        ${{ version: 0.3 }}     | ${mockedLogError}   | ${`Unsupported config file version: "0.3", string expected\n  File: "${path.resolve('filename')}"`}
    `('validateRawConfigVersion $config', ({ config, mocked, expected }) => {
        validateRawConfigVersion(cf('filename', config));
        expect(mocked).toHaveBeenCalledWith(expected);
    });

    test('ConfigurationLoaderFailedToResolveError keeps its fields but leaves them out of a display of the error', () => {
        const relativeTo = new URL('https://user:token@example.invalid/cspell.json?key=abc#part');
        const error = new ConfigurationLoaderFailedToResolveError('./missing.json', relativeTo);
        expect(error.configurationFile).toBe('./missing.json');
        expect(error.relativeTo).toBe(relativeTo);
        expect(Object.keys(error)).not.toContain('relativeTo');
        expect(inspect(error)).not.toContain('token');
    });

    test('validateRawConfigVersion names a URL without its user name, password, query or fragment', () => {
        const url = new URL('https://user:token@example.invalid/cspell.json?key=abc#part');
        validateRawConfigVersion(cf(url, { version: '0.1' }));
        expect(mockedLogWarning).toHaveBeenCalledWith(
            'Legacy config file version found: "0.1", upgrade to "0.2"\n  File: "https://example.invalid/cspell.json"',
        );
    });

    test('create', () => {
        const loader = getDefaultConfigLoader();
        const cfgFile = loader.createCSpellConfigFile(import.meta.url, {});

        expect(cfgFile.url.href).toBe(import.meta.url);
        expect(cfgFile).toBeInstanceOf(CSpellConfigFile);
        expect(cfgFile).toBeInstanceOf(CSpellConfigFileInMemory);
        expect(cfgFile.virtual).toBe(true);
    });

    test('create with a path or a URL to the same file', () => {
        const loader = getDefaultConfigLoader();
        const settings: CSpellUserSettings = {};
        const filename = fileURLToPath(import.meta.url);
        const cfgFile = loader.createCSpellConfigFile(filename, settings);

        expect(loader.createCSpellConfigFile(filename, settings)).toBe(cfgFile);
        expect(loader.createCSpellConfigFile(new URL(import.meta.url), settings)).toBe(cfgFile);
        expect(loader.createCSpellConfigFile(import.meta.url, settings)).toBe(cfgFile);
    });
});

describe('ConfigLoader with VirtualFS', () => {
    const publicURL = new URL('vscode-fs://github/streetsidesoftware/public-samples/');
    const publicFileURL = new URL('public-sample/', pathToFileURL(path.resolve('/')));

    function pURL(path: string, rel = publicURL): URL {
        return new URL(path, rel);
    }

    test.each`
        file                                       | expectedConfig
        ${'dot-config/.config/cspell.config.yaml'} | ${cf(pURL('dot-config/.config/cspell.config.yaml'), { name: 'Nested in .config' })}
        ${'yaml-config/cspell.yaml'}               | ${cf(pURL('yaml-config/cspell.yaml'), { id: 'Yaml Example Config' })}
    `('ReadRawSettings from $file', async ({ file, expectedConfig }) => {
        const vfs = createVirtualFS();
        const redirectProvider = createRedirectProvider('test', publicURL, sURL('./'));
        vfs.registerFileSystemProvider(redirectProvider);

        const fileURL = pURL(file);

        // Make sure we can read the file without using the loader.
        const rawFilePrivate = await vfs.fs.readFile(sURL(file));
        expect(rawFilePrivate.url.href).toBe(sURL(file).href);

        const rawFile = await vfs.fs.readFile(fileURL);
        expect(rawFile.url.href).toBe(fileURL.href);

        // Use the loader
        const loader = createConfigLoader(vfs.fs);
        const cfg = await loader.readConfigFile(fileURL, publicURL);
        expect(cfg).not.instanceOf(Error);
        assert(!(cfg instanceof Error));
        const searchResult = configToRawSettings(cfg);
        expect(searchResult.__importRef?.filename).toEqual(toFilePathOrHref(expectedConfig.url));
        expect(searchResult).toEqual(oc(expectedConfig.settings));
    });

    test.each`
        file                                    | expectedConfig                                                                   | expectedImportErrors
        ${'README.md'}                          | ${cfg(pURL('.cspell.json'), {})}                                                 | ${[]}
        ${'bug-fixes/bug345.ts'}                | ${cfg(pURL('bug-fixes/cspell.json'), {})}                                        | ${[]}
        ${uh('linked/file.txt', publicFileURL)} | ${cfg(uh('linked/cspell.config.js', publicFileURL), { __importRef: undefined })} | ${[]}
        ${'linked/file.txt'}                    | ${cfg(pURL('.cspell.json') /* .js not loaded */, {})}                            | ${[]}
        ${'yaml-config/README.md'}              | ${cfg(pURL('yaml-config/cspell.yaml'), { id: 'Yaml Example Config' })}           | ${['cspell-imports.json']}
    `('Search check from $file', async ({ file, expectedConfig, expectedImportErrors }) => {
        const vfs = createVirtualFS();
        const redirectProvider = createRedirectProvider('test', publicURL, sURL('./'));
        vfs.registerFileSystemProvider(redirectProvider);

        const fileURL = pURL(file);
        const loader = createConfigLoader(vfs.fs);

        const searchResult = await loader.searchForConfig(fileURL);
        expect(searchResult?.__importRef).toEqual(
            expectedConfig.__importRef ? expect.objectContaining(expectedConfig.__importRef) : undefined,
        );
        // expect(searchResult).toEqual(expect.objectContaining(expectedConfig));
        const errors = extractImportErrors(searchResult || {});
        expect(errors).toHaveLength(expectedImportErrors.length);
        expect(errors).toEqual(
            expect.arrayContaining(
                (expectedImportErrors as string[]).map((filename) =>
                    expect.objectContaining({ filename: expect.stringContaining(filename) }),
                ),
            ),
        );
    });

    test.each`
        file                       | expectedConfig                                                                     | expectedImportErrors
        ${'README.md'}             | ${cfg(u('.cspell.json', publicFileURL), {})}                                       | ${[]}
        ${'bug-fixes/bug345.ts'}   | ${cfg(u('bug-fixes/cspell.json', publicFileURL), {})}                              | ${[]}
        ${'linked/file.txt'}       | ${cfg(u('.cspell.json', publicFileURL) /* not trusted == .js not loaded */, {})}   | ${[]}
        ${'yaml-config/README.md'} | ${cfg(u('yaml-config/cspell.yaml', publicFileURL), { id: 'Yaml Example Config' })} | ${['cspell-imports.json']}
    `('Search untrusted $file', async ({ file, expectedConfig, expectedImportErrors }) => {
        const vfs = createVirtualFS();
        const redirectProvider = createRedirectProvider('test', publicFileURL, sURL('./'));
        vfs.registerFileSystemProvider(redirectProvider);

        const fileURL = u(file, publicFileURL);
        const loader = createConfigLoader(vfs.fs);
        loader.setIsTrusted(false);

        const searchResult = await loader.searchForConfig(fileURL);
        expect(searchResult?.__importRef).toEqual(
            expectedConfig.__importRef ? expect.objectContaining(expectedConfig.__importRef) : undefined,
        );
        // expect(searchResult).toEqual(expect.objectContaining(expectedConfig));
        const errors = extractImportErrors(searchResult || {});
        expect(errors).toHaveLength(expectedImportErrors.length);
        expect(errors).toEqual(
            expect.arrayContaining(
                (expectedImportErrors as string[]).map((filename) =>
                    expect.objectContaining({ filename: expect.stringContaining(filename) }),
                ),
            ),
        );
    });

    test.each`
        file                          | expectedConfig
        ${'./.cspell.json'}           | ${cf(u('.cspell.json', publicFileURL), {})}
        ${'./bug-fixes/cspell.json'}  | ${cf(u('bug-fixes/cspell.json', publicFileURL), {})}
        ${defaultConfigFileModuleRef} | ${cf(u('packages/cspell-bundled-dicts/cspell-default.json', pathRepoRootURL), {})}
    `('Search resolve untrusted $file', async ({ file, expectedConfig }) => {
        const vfs = createVirtualFS();
        const redirectProvider = createRedirectProvider('test', publicFileURL, sURL('./'));
        vfs.registerFileSystemProvider(redirectProvider);
        const loader = createConfigLoader(vfs.fs);
        loader.setIsTrusted(false);

        const location = await loader.resolveConfigFileLocation(file, publicFileURL);

        const configFile = await loader.readConfigFile(file, publicFileURL);

        expect(configFile).not.toBeInstanceOf(Error);
        assert(!(configFile instanceof Error));
        expect(configFile.url.href).toBe(location?.href);
        expect(configFile.url.href).toBe(expectedConfig.url.href);

        const config = await loader.mergeConfigFileWithImports(configFile);
        expect(config).toBeDefined();
        const errors = extractImportErrors(config);
        expect(errors).toHaveLength(0);
    });

    test.each`
        file
        ${'./linked/cspell.config.js'}
    `('Error reading untrusted $file', async ({ file }) => {
        const vfs = createVirtualFS();
        const redirectProvider = createRedirectProvider('test', publicFileURL, sURL('./'));
        vfs.registerFileSystemProvider(redirectProvider);
        const loader = createConfigLoader(vfs.fs);
        loader.setIsTrusted(false);

        const location = await loader.resolveConfigFileLocation(file, publicFileURL);
        const configFile = await loader.readConfigFile(file, publicFileURL);

        expect(configFile).toBeInstanceOf(Error);
        assert(configFile instanceof Error);
        expect(configFile.cause).toEqual(expectError(`Untrusted URL: "${location?.href}"`));
    });

    test('cspell-vfs://', async () => {
        const vfs = createVirtualFS();
        const loader = createConfigLoader(vfs.fs);

        const dataUrl = 'cspell-vfs:///configLoader/test.txt';

        const config: Pick<CSpellUserSettings, 'vfs'> = {
            vfs: {
                [dataUrl]: { data: 'test' },
            },
        };

        const configFile = loader.createCSpellConfigFile(import.meta.url, config);
        await loader.mergeConfigFileWithImports(configFile);
        await expect(vfs.fs.readFile(new URL(dataUrl), 'utf8')).resolves.toEqual(
            expect.objectContaining({ content: 'test' }),
        );
        // Check that we did not pollute the global VFS with the test file.
        await expect(getDefaultVirtualFs().fs.readFile(new URL(dataUrl), 'utf8')).rejects.toThrow(
            'Not found: cspell-vfs:///configLoader/test.txt',
        );
    });

    test('vfs with file url', async () => {
        const vfs = createVirtualFS();
        const loader = createConfigLoader(vfs.fs);

        const dataUrl = new URL('/tmp/my_file.txt', import.meta.url).href;

        const config: Pick<CSpellUserSettings, 'vfs'> = {
            vfs: {
                [dataUrl]: { data: 'test' },
            },
        };

        const configFile = loader.createCSpellConfigFile(import.meta.url, config);
        const merged = await loader.mergeConfigFileWithImports(configFile);
        const message = `Failed to load "${relativeToCwd(configFile.url)}":\n- Invalid virtual file URL: ${dataUrl}`;
        expect(extractImportErrors(merged)).toEqual([oc({ error: expectError(message) })]);
    });
});

describe('mergeConfigFilesWithImports', () => {
    test('merges in the order given', async () => {
        const loader = createConfigLoader();
        const base = loader.createCSpellConfigFile(new URL('base/cspell.json', import.meta.url), {
            language: 'en',
            words: ['base'],
        });
        const ci = loader.createCSpellConfigFile(new URL('ci/cspell.json', import.meta.url), {
            language: 'en-GB',
            words: ['ci'],
        });

        const settings = await loader.mergeConfigFilesWithImports([base, ci]);
        const reversed = await loader.mergeConfigFilesWithImports([ci, base]);

        expect(settings).toEqual(expect.objectContaining({ language: 'en-GB', words: ['base', 'ci'] }));
        expect(reversed).toEqual(expect.objectContaining({ language: 'en', words: ['ci', 'base'] }));
    });

    test('resolves the imports of each file', async () => {
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(new URL('cspell.json', import.meta.url), {
            import: [srcSampleSettingsFilename],
        });
        const other = loader.createCSpellConfigFile(new URL('other/cspell.json', import.meta.url), {
            words: ['other'],
        });

        const settings = await loader.mergeConfigFilesWithImports([configFile, other]);
        const imported = await loader.mergeConfigFileWithImports(configFile);

        expect(settings.words).toEqual([...(imported.words ?? []), 'other']);
        expect(getSources(settings)).toEqual(expect.arrayContaining(getSources(imported)));
    });

    test('keeps the error of an import that fails', async () => {
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(new URL('cspell.json', import.meta.url), {
            import: ['./missing/cspell.json'],
        });
        const other = loader.createCSpellConfigFile(new URL('other/cspell.json', import.meta.url), {
            words: ['other'],
        });

        const settings = await loader.mergeConfigFilesWithImports([configFile, other]);

        expect(extractImportErrors(settings)).toEqual([
            expect.objectContaining({ filename: expect.stringContaining('missing'), error: expect.any(Error) }),
        ]);
    });

    test('an empty list gives empty settings', async () => {
        const loader = createConfigLoader();

        const settings = await loader.mergeConfigFilesWithImports([]);

        expect(Object.keys(settings)).toEqual([]);
    });
});

function u(url: string | URL, ref?: string | URL): URL {
    return new URL(url, ref);
}

function uh(url: string | URL, ref?: string | URL): string {
    return u(url, ref).href;
}

describe('Validate resolveGlobRoot', () => {
    const vfsDicts = 'vscode-vfs://github/streetsidesoftware/cspell-dicts/';
    const vfsScoped = 'vscode-vfs://github/o/r/packages/@scope/x/';

    test.each`
        globRoot                        | cfgUrl                                                                 | expected
        ${undefined}                    | ${import.meta.url}                                                     | ${rp(fileURLToPath(u('.', import.meta.url)))}
        ${undefined}                    | ${uh('../not/found/cfg.json', import.meta.url)}                        | ${fileURLToPath(u('../not/found', import.meta.url))}
        ${undefined}                    | ${uh('./.config/.cspell.json', import.meta.url)}                       | ${rp(fileURLToPath(u('.', import.meta.url)))}
        ${undefined}                    | ${cUrl(import.meta.url, { scheme: 'vscode-vfs' }).href}                | ${uh('.', cUrl(import.meta.url, { scheme: 'vscode-vfs' }))}
        ${undefined}                    | ${uh('vscode-vfs://github/streetsidesoftware/cspell-dicts/README.md')} | ${'vscode-vfs://github/streetsidesoftware/cspell-dicts/'}
        ${'..'}                         | ${uh('vscode-vfs://github/streetsidesoftware/cspell-dicts/README.md')} | ${'vscode-vfs://github/streetsidesoftware/'}
        ${'..' + path.sep + 'frontend'} | ${uh('vscode-vfs://github/streetsidesoftware/cspell-dicts/README.md')} | ${'vscode-vfs://github/streetsidesoftware/frontend/'}
        ${'.'}                          | ${import.meta.url}                                                     | ${rp(fileURLToPath(u('.', import.meta.url)))}
        ${'docs'}                       | ${import.meta.url}                                                     | ${rp(fileURLToPath(u('docs', import.meta.url)))}
        ${'../other'}                   | ${import.meta.url}                                                     | ${rp(fileURLToPath(u('../other', import.meta.url)))}
        ${'.'}                          | ${uh('.config/cspell.json', vfsDicts)}                                 | ${vfsDicts + '.config/'}
        ${'docs'}                       | ${uh('.config/cspell.json', vfsDicts)}                                 | ${vfsDicts + '.config/docs/'}
        ${'.'}                          | ${uh('.vscode/cspell.json', vfsDicts)}                                 | ${vfsDicts + '.vscode/'}
        ${'../other'}                   | ${uh('.vscode/cspell.json', vfsDicts)}                                 | ${vfsDicts + 'other/'}
        ${undefined}                    | ${uh('cspell.json', vfsScoped)}                                        | ${'vscode-vfs://github/o/r/packages/%40scope/x/'}
        ${'.'}                          | ${uh('cspell.json', vfsScoped)}                                        | ${'vscode-vfs://github/o/r/packages/%40scope/x/'}
        ${'${root}'}                    | ${import.meta.url}                                                     | ${'${root}'}
        ${'${root}/docs'}               | ${import.meta.url}                                                     | ${'${root}/docs'}
        ${'${cwd}/docs'}                | ${import.meta.url}                                                     | ${'${cwd}/docs'}
    `('resolveGlobRoot $globRoot, $cfgUrl', ({ globRoot, cfgUrl, expected }) => {
        const url = toFileUrl(cfgUrl);
        const r = resolveGlobRoot({ globRoot }, url, {});
        expect(r).toEqual(expected);
    });
});

describe.each(['.vscode', '.config'])('resolveGlobRoot for a config file in %s', (folder) => {
    const cfgUrl = toFileUrl(uh(`./${folder}/cspell.json`, import.meta.url));
    const folderAbove = rp(fileURLToPath(u('.', import.meta.url)));
    const cfgFolder = path.join(folderAbove, folder);
    const root = pathToFileURL(rp('samples/'));

    test.each`
        settings                                  | context                                | expected
        ${{}}                                     | ${{}}                                  | ${folderAbove}
        ${{ version: '0.2' }}                     | ${{}}                                  | ${folderAbove}
        ${{ version: '0.1' }}                     | ${{}}                                  | ${'${cwd}'}
        ${{ globRoot: '${cwd}' }}                 | ${{}}                                  | ${'${cwd}'}
        ${{ globRoot: '${root}' }}                | ${{}}                                  | ${'${root}'}
        ${{ globRoot: '.' }}                      | ${{}}                                  | ${cfgFolder}
        ${{ globRoot: 'docs' }}                   | ${{}}                                  | ${path.join(cfgFolder, 'docs')}
        ${{ globRoot: '../other' }}               | ${{}}                                  | ${path.join(folderAbove, 'other')}
        ${{}}                                     | ${{ legacyGlobBehavior: false }}       | ${folderAbove}
        ${{}}                                     | ${{ root: null }}                      | ${folderAbove}
        ${{ version: '0.1' }}                     | ${{ root: null }}                      | ${'${cwd}'}
        ${{}}                                     | ${{ root }}                            | ${'${root}'}
        ${{ version: '0.1' }}                     | ${{ root }}                            | ${'${root}'}
        ${{ version: '0.2' }}                     | ${{ root }}                            | ${folderAbove}
        ${{ globRoot: '${cwd}' }}                 | ${{ root }}                            | ${'${cwd}'}
        ${{ version: '0.2', globRoot: '${cwd}' }} | ${{ root }}                            | ${'${cwd}'}
        ${{ globRoot: '${root}' }}                | ${{ root }}                            | ${'${root}'}
        ${{}}                                     | ${{ root, legacyGlobBehavior: true }}  | ${'${root}'}
        ${{}}                                     | ${{ root, legacyGlobBehavior: false }} | ${folderAbove}
        ${{ version: '0.1' }}                     | ${{ root, legacyGlobBehavior: false }} | ${'${root}'}
        ${{ globRoot: '${cwd}' }}                 | ${{ root, legacyGlobBehavior: false }} | ${'${cwd}'}
    `('settings: $settings, context: $context', ({ settings, context, expected }) => {
        expect(resolveGlobRoot(settings, cfgUrl, context)).toEqual(expected);
    });

    test('CSPELL_GLOB_ROOT is not read', () => {
        vi.stubEnv('CSPELL_GLOB_ROOT', rp('samples'));
        expect(resolveGlobRoot({}, cfgUrl, {})).toEqual(folderAbove);
        expect(resolveGlobRoot({ version: '0.1' }, cfgUrl, {})).toEqual('${cwd}');
        vi.unstubAllEnvs();
    });
});

describe('setContext', () => {
    async function writeConfig(name: string, settings?: CSpellUserSettings): Promise<string> {
        const tempDir = await createTempFolder(import.meta.url, name);
        const filename = path.join(tempDir, 'cspell.json');
        await fsp.writeFile(filename, JSON.stringify(settings ?? { ignorePaths: ['/generated/**'] }));
        return filename;
    }

    test('a new root clears the cached config files', async () => {
        const filename = await writeConfig('set-context-root');
        const loader = createConfigLoader();
        const before = await loader.readSettingsAsync(filename);
        expect(before.globRoot).toBe(path.dirname(filename));

        loader.setContext({ root: pathToFileURL(rp('samples/')) });
        const after = await loader.readSettingsAsync(filename);
        expect(after.globRoot).toBe('${root}');

        loader.setContext({});
        expect((await loader.readSettingsAsync(filename)).globRoot).toBe(path.dirname(filename));
    });

    test('disabling legacyGlobBehavior clears the cached config files', async () => {
        const filename = await writeConfig('set-context-legacy');
        const root = pathToFileURL(rp('samples/'));
        const loader = createConfigLoader(undefined, { root });
        expect((await loader.readSettingsAsync(filename)).globRoot).toBe('${root}');

        loader.setContext({ root, legacyGlobBehavior: false });
        expect((await loader.readSettingsAsync(filename)).globRoot).toBe(path.dirname(filename));
    });

    test('records a warning on a config file whose globs the legacy glob behavior moves', async () => {
        mockedLogWarning.mockClear();
        const filename = await writeConfig('set-context-warning');
        const root = pathToFileURL(rp('samples/'));
        const loader = createConfigLoader(undefined, { root });
        const settings = await loader.readSettingsAsync(filename);
        expect(settings.__importRef?.warnings).toEqual([
            expect.objectContaining({ code: 'legacy-glob-behavior', globRoot: '.' }),
        ]);
        expect(mockedLogWarning).not.toHaveBeenCalled();

        loader.setContext({ root, legacyGlobBehavior: false });
        expect((await loader.readSettingsAsync(filename)).__importRef?.warnings).toBeUndefined();
    });

    test.each`
        name                           | settings
        ${'set-context-single-ignore'} | ${{ ignorePaths: 'generated/**' }}
        ${'set-context-single-files'}  | ${{ files: 'src/**' }}
        ${'set-context-no-filename'}   | ${{ overrides: [{ words: ['zqxword'] }] }}
    `('loads a config file with $settings under the legacy glob behavior', async ({ name, settings }) => {
        const filename = await writeConfig(name, settings);
        const loader = createConfigLoader(undefined, { root: pathToFileURL(rp('samples/')) });
        const result = await loader.readSettingsAsync(filename);
        expect(result.__importRef?.error).toBeUndefined();
    });

    test('the same context keeps the cached config files', async () => {
        const filename = await writeConfig('set-context-same');
        const loader = createConfigLoader(undefined, { root: pathToFileURL(rp('samples/')) });
        const before = await loader.readSettingsAsync(filename);

        loader.setContext({ root: pathToFileURL(rp('samples/')), legacyGlobBehavior: true });
        expect(await loader.readSettingsAsync(filename)).toBe(before);
    });
});

describe('Validate Dependencies', () => {
    test.each`
        filename                    | relativeTo   | expected
        ${rp('cspell.config.json')} | ${undefined} | ${{ configFiles: [rr('cspell.json'), rp('cspell.config.json')], dictionaryFiles: [rr('cspell-dict.txt'), rr('cspell-ignore-words.txt')] }}
    `('tests readSettings $filename $relativeTo', async ({ filename, relativeTo, expected }) => {
        const settings = await readSettings(filename, relativeTo);
        const dependencies = extractDependencies(settings);
        expect(dependencies).toEqual(expected);
    });
});

describe('placeholders in config paths', () => {
    const configURL = new URL('placeholders/cspell.json', import.meta.url);
    const unset = '"${env:CSPELL_TEST_UNSET}" - not set';
    const urlRule = 'placeholders are not allowed inside a URL';
    const notInURL = 'environment variables are not allowed in a path written as a URL';
    const onlyLocal = 'environment variables are only allowed in a local config file';
    const remoteURL = new URL('https://example.com/cspell.json');

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test.each`
        settings                                                                                                            | file
        ${{ import: ['${env:CSPELL_TEST_UNSET}/cspell.json'] }}                                                             | ${'${env:CSPELL_TEST_UNSET}/cspell.json'}
        ${{ reporters: ['${env:CSPELL_TEST_UNSET}/reporter.js'] }}                                                          | ${'${env:CSPELL_TEST_UNSET}/reporter.js'}
        ${{ reporters: [['${env:CSPELL_TEST_UNSET}/reporter.js', {}]] }}                                                    | ${'${env:CSPELL_TEST_UNSET}/reporter.js'}
        ${{ dictionaryDefinitions: [dict({ path: '${env:CSPELL_TEST_UNSET}/words.txt' })] }}                                | ${'${env:CSPELL_TEST_UNSET}/words.txt'}
        ${{ dictionaryDefinitions: [dict({ path: './words.txt', btrie: '${env:CSPELL_TEST_UNSET}/words.btrie' })] }}        | ${'${env:CSPELL_TEST_UNSET}/words.btrie'}
        ${{ languageSettings: [{ languageId: 'md', dictionaryDefinitions: [dict()] }] }}                                    | ${'${env:CSPELL_TEST_UNSET}/words.txt'}
        ${{ overrides: [{ filename: '*.md', dictionaryDefinitions: [dict()] }] }}                                           | ${'${env:CSPELL_TEST_UNSET}/words.txt'}
        ${{ overrides: [{ filename: '*.md', languageSettings: [{ languageId: 'md', dictionaryDefinitions: [dict()] }] }] }} | ${'${env:CSPELL_TEST_UNSET}/words.txt'}
        ${{ dictionaryDefinitions: [{ name: 'words', path: '${env:CSPELL_TEST_UNSET}/../q', file: 'words.txt' }] }}         | ${'${env:CSPELL_TEST_UNSET}/../q/words.txt'}
    `('a substitution that fails rejects the config file $file', async ({ settings, file }) => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { words: ['sample'], ...settings });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            { filename: toFilePathOrHref(configURL), error: expectError(placeholderMessage([file], [unset])) },
        ]);
        expect(config.words).toBeUndefined();
        expect(config.dictionaryDefinitions).toBeUndefined();
    });

    test('each path and each placeholder that fails is listed once', async () => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        vi.stubEnv('CSPELL_TEST_OTHER', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            import: ['${env:CSPELL_TEST_UNSET}/cspell.json'],
            dictionaryDefinitions: [dict({ btrie: '${env:CSPELL_TEST_OTHER}/words.btrie' })],
            reporters: ['${env:CSPELL_TEST_UNSET}/reporter.js'],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config).map((e) => e.error.message)).toEqual([
            [
                `Failed to resolve placeholders in "${relativeToCwd(configURL)}", in the following paths:`,
                '- "${env:CSPELL_TEST_UNSET}/cspell.json"',
                '- "${env:CSPELL_TEST_UNSET}/words.txt"',
                '- "${env:CSPELL_TEST_OTHER}/words.btrie"',
                '- "${env:CSPELL_TEST_UNSET}/reporter.js"',
                '',
                'Failed to resolve placeholders:',
                '- "${env:CSPELL_TEST_UNSET}" - not set',
                '- "${env:CSPELL_TEST_OTHER}" - not set',
            ].join('\n'),
        ]);
    });

    test('a rejected config file lists its paths and placeholders', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'secret-value');
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        vi.stubGlobal('Deno', {
            permissions: {
                querySync: ({ variable }: { variable: string }) => ({
                    state: variable === 'CSPELL_TEST_DENIED' ? 'prompt' : 'granted',
                }),
            },
        });
        const both = '${env:CSPELL_TEST_UNSET}/${env:CSPELL_TEST_DENIED}/words.txt';
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            import: ['https://example.com/${env:CSPELL_TEST_SET}/cspell.json'],
            dictionaryDefinitions: [
                dict({ path: both }),
                dict({ name: 'missing', path: '${env:CSPELL_TEST_SET}/a.txt' }),
            ],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const [ref, ...rest] = extractImportErrors(config);
        expect(rest).toEqual([]);
        expect(ref.error).toBeInstanceOf(ConfigFileRejectedError);
        const error = ref.error as ConfigFileRejectedError;
        expect(error.configurationFile).toBe(toFilePathOrHref(configURL));
        expect(error.errors.every((e) => e instanceof FilePathError)).toBe(true);
        expect(error.errors.map((e) => e.toJSON())).toEqual([
            {
                name: 'FilePathError',
                rawPath: 'https://example.com/${env:CSPELL_TEST_SET}/cspell.json',
                message: notInURL,
            },
            {
                name: 'PlaceholderSubstitutionError',
                rawPath: both,
                issues: [
                    { name: 'CSPELL_TEST_UNSET', issue: 'notSet' },
                    { name: 'CSPELL_TEST_DENIED', issue: 'noAccess' },
                ],
                message: '"${env:CSPELL_TEST_UNSET}" - not set, "${env:CSPELL_TEST_DENIED}" - no access',
            },
            { name: 'FilePathError', rawPath: '${env:CSPELL_TEST_SET}/a.txt', message: 'not found' },
        ]);
        expect(error.message).toBe(
            [
                `Failed to resolve placeholders in "${relativeToCwd(configURL)}", in the following paths:`,
                `- "${both}"`,
                '',
                'Failed to resolve placeholders:',
                '- "${env:CSPELL_TEST_UNSET}" - not set',
                '- "${env:CSPELL_TEST_DENIED}" - no access',
                '',
                `Failed to resolve paths in "${relativeToCwd(configURL)}":`,
                `- "https://example.com/\${env:CSPELL_TEST_SET}/cspell.json" - ${notInURL}`,
                '- "${env:CSPELL_TEST_SET}/a.txt" - not found',
            ].join('\n'),
        );
        expect(JSON.stringify(error.errors)).not.toContain('secret');
        expect(error.message).not.toContain('secret');
    });

    test('a placeholder in the legacy file field is replaced', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-legacy-file');
        await fsp.mkdir(path.join(tempDir, 'dicts'), { recursive: true });
        await fsp.writeFile(path.join(tempDir, 'dicts', 'words.txt'), 'word\n');
        vi.stubEnv('CSPELL_TEST_SET', 'words');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(pathToFileURL(path.join(tempDir, 'cspell.json')), {
            dictionaryDefinitions: [{ name: 'words', path: './dicts', file: '${env:CSPELL_TEST_SET}.txt' }],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.dictionaryDefinitions?.[0].path).toBe(path.join(tempDir, 'dicts', 'words.txt'));
    });

    test('a placeholder followed by .. stays in the raw path', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'sub');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: '${env:CSPELL_TEST_SET}/..', file: 'dict/missing.txt' }],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({ error: expectError(pathMessage('${env:CSPELL_TEST_SET}/../dict/missing.txt', 'not found')) }),
        ]);
    });

    test.each`
        dictionary                                                                     | file
        ${{ path: '${env:CSPELL_TEST_SET}', file: '${env:CSPELL_TEST_OTHER}.txt' }}    | ${'${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_OTHER}.txt'}
        ${{ btrie: '${env:CSPELL_TEST_SET}', file: '${env:CSPELL_TEST_OTHER}.btrie' }} | ${'${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_OTHER}.btrie'}
    `('a dictionary path is joined with the file field before substitution $file', async ({ dictionary, file }) => {
        vi.stubEnv('CSPELL_TEST_SET', 'https://example.com/dicts');
        vi.stubEnv('CSPELL_TEST_OTHER', 'secret-value');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', ...dictionary }],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const messages = extractImportErrors(config).flatMap((e) => e.error.message.split('\n'));
        expect(messages).toContain(`- "${file}" - ${urlRule}`);
    });

    test('a URL from a variable in the path field is joined with the file field', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'https://example.com/dicts');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: '${env:CSPELL_TEST_SET}', file: 'words.txt' }],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.dictionaryDefinitions?.[0].path).toBe('https://example.com/dicts/words.txt');
        expect(rawPaths(config)).toEqual(['${env:CSPELL_TEST_SET}/words.txt']);
    });

    test('a variable in the file field of a path written as a URL rejects the config file', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'secret-value');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [
                { name: 'words', path: 'https://example.com/dicts', file: '${env:CSPELL_TEST_SET}.txt' },
            ],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const file = 'https://example.com/dicts/${env:CSPELL_TEST_SET}.txt';
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(pathMessage(file, notInURL)) })]);
    });

    test('a failed substitution is reported with a reporter that is not found', async () => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [dict()],
            reporters: ['./nowhere/reporter.mjs'],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const expected = [
            placeholderMessage(['${env:CSPELL_TEST_UNSET}/words.txt'], [unset]),
            loadMessage('Not found: "./nowhere/reporter.mjs"'),
        ].join('\n\n');
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(expected) })]);
    });

    test('a dictionary in a config file imported in a circle has its path replaced', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-circular');
        const fileA = path.join(tempDir, 'a.json');
        const fileB = path.join(tempDir, 'b.json');
        const words = { name: 'words', path: '${env:CSPELL_TEST_SET}/words.txt' };
        await fsp.writeFile(fileA, JSON.stringify({ import: ['./b.json'], dictionaryDefinitions: [words] }));
        await fsp.writeFile(fileB, JSON.stringify({ import: ['./a.json'] }));
        await fsp.writeFile(path.join(tempDir, 'words.txt'), 'word\n');
        vi.stubEnv('CSPELL_TEST_SET', tempDir);
        const loader = createConfigLoader();

        const config = await loader.readSettingsAsync(fileA);

        const defs = calcDictionaryDefsToLoad({ ...config, dictionaries: ['words'] });
        expect(defs.map((def) => def.path)).toEqual([path.join(tempDir, 'words.txt')]);
    });

    test.each`
        file
        ${'${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_UNSET}/words.txt'}
        ${'~/${env:CSPELL_TEST_UNSET}/words.txt'}
    `('an error names the raw path of a placeholder that is not set $file', async ({ file }) => {
        await expectRawPathError(file, 'secret-value', placeholderMessage([file], [unset]));
    });

    test.each`
        file                                                           | value                              | reason
        ${'${env:CSPELL_TEST_SET}/words.txt'}                          | ${'https://secret host'}           | ${'not a valid URL'}
        ${'${env:CSPELL_TEST_SET}/words.txt'}                          | ${'file:///secret/%zz'}            | ${'not a valid URL'}
        ${'${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_OTHER}/words.txt'} | ${'https://secret.example'}        | ${urlRule}
        ${'${env:CSPELL_TEST_SET}${pathSeparator}words.txt'}           | ${'https://secret.example'}        | ${urlRule}
        ${'x${env:CSPELL_TEST_SET}/words.txt'}                         | ${'https://secret.example'}        | ${urlRule}
        ${'${env:CSPELL_TEST_SET}/${unknown}/words.txt'}               | ${'https://secret.example'}        | ${urlRule}
        ${'${env:CSPELL_TEST_SET}/words.txt'}                          | ${'https://secret.example/${cwd}'} | ${urlRule}
    `('an error names the raw path $file $value', async ({ file, value, reason }) => {
        await expectRawPathError(file, value, pathMessage(file, reason));
    });

    async function expectRawPathError(file: string, value: string, expected: string): Promise<void> {
        vi.stubEnv('CSPELL_TEST_SET', value);
        vi.stubEnv('CSPELL_TEST_OTHER', 'other');
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const loader = createConfigLoader();
        const settingsList: CSpellUserSettings[] = [
            { import: [file] },
            { reporters: [file] },
            { dictionaryDefinitions: [{ name: 'words', path: file }] },
        ];

        for (const settings of settingsList) {
            const configFile = loader.createCSpellConfigFile(configURL, settings);
            const config = await loader.mergeConfigFileWithImports(configFile);
            const errors = extractImportErrors(config);
            expect(errors).toEqual([oc({ error: expectError(expected) })]);
            expect(errors[0].error.message).not.toContain('secret');
            loader.clearCachedSettingsFiles();
        }
    }

    test.each`
        file                                                      | config       | reason
        ${'https://${env:CSPELL_TEST_SET}/words.txt'}             | ${configURL} | ${notInURL}
        ${'https://example.com/${env:CSPELL_TEST_SET}/words.txt'} | ${configURL} | ${notInURL}
        ${'file:///${env:CSPELL_TEST_SET}/words.txt'}             | ${configURL} | ${notInURL}
        ${'https://${env:CSPELL_TEST_SET}/words.txt'}             | ${remoteURL} | ${onlyLocal}
        ${'${env:CSPELL_TEST_SET}/words.txt'}                     | ${remoteURL} | ${onlyLocal}
    `('a path that gets no substitution cannot hold a variable $file $config', async ({ file, config, reason }) => {
        vi.stubEnv('CSPELL_TEST_SET', 'secret.example');
        const loader = createConfigLoader();
        const settingsList: CSpellUserSettings[] = [
            { import: [file] },
            { reporters: [file] },
            { dictionaryDefinitions: [{ name: 'words', path: file }] },
        ];

        for (const settings of settingsList) {
            const configFile = loader.createCSpellConfigFile(config, settings);
            const result = await loader.mergeConfigFileWithImports(configFile);
            expect(extractImportErrors(result)).toEqual([
                oc({ error: expectError(pathMessage(file, reason, config)) }),
            ]);
            loader.clearCachedSettingsFiles();
        }
    });

    test.skipIf(process.platform === 'win32')('a value that names a file on another host is rejected', async () => {
        const file = '${env:CSPELL_TEST_SET}/cspell.json';
        vi.stubEnv('CSPELL_TEST_SET', '//secret-host/share');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(pathMessage(file, 'not a valid URL')) })]);
    });

    test('a language setting with a nested languageSettings field is read', async () => {
        const settings = {
            words: ['sample'],
            languageSettings: [{ languageId: '*', languageSettings: {} }],
        } as unknown as CSpellUserSettings;
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.words).toEqual(['sample']);
    });

    test.each`
        file                                                    | expected
        ${'${env:CSPELL_TEST_SET}/words.txt'}                   | ${'https://example.com/dicts/words.txt'}
        ${'${env:CSPELL_TEST_SET}/%24%7B_UNKNOWN%7D/words.txt'} | ${'https://example.com/dicts/%24%7B_UNKNOWN%7D/words.txt'}
    `('a URL can come from a single variable at the start of the path $file', async ({ file, expected }) => {
        vi.stubEnv('CSPELL_TEST_SET', 'https://example.com/dicts');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { dictionaryDefinitions: [dict({ path: file })] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.dictionaryDefinitions?.map((def) => def.path)).toEqual([expected]);
        expect(rawPaths(config)).toEqual([file]);
    });

    test('a variable Deno does not allow reading rejects the config file', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'value');
        vi.stubGlobal('Deno', { permissions: { querySync: () => ({ state: 'prompt' }) } });
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}/words.txt';
        const configFile = loader.createCSpellConfigFile(configURL, { dictionaryDefinitions: [dict({ path: file })] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({ error: expectError(placeholderMessage([file], ['"${env:CSPELL_TEST_SET}" - no access'])) }),
        ]);
    });

    test('several variables that are not set are each listed', async () => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        vi.stubEnv('CSPELL_TEST_UNSET_2', undefined);
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_UNSET}/${env:CSPELL_TEST_UNSET_2}/words.txt';
        const configFile = loader.createCSpellConfigFile(configURL, { dictionaryDefinitions: [dict({ path: file })] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const issues = [unset, '"${env:CSPELL_TEST_UNSET_2}" - not set'];
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(placeholderMessage([file], issues)) })]);
    });

    test('a variable set to an empty string is replaced with nothing', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-empty');
        await fsp.writeFile(path.join(tempDir, 'words.txt'), 'word\n');
        vi.stubEnv('CSPELL_TEST_EMPTY', '');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(pathToFileURL(path.join(tempDir, 'cspell.json')), {
            dictionaryDefinitions: [dict({ path: './${env:CSPELL_TEST_EMPTY}words.txt' })],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.dictionaryDefinitions?.map((def) => def.path)).toEqual([path.join(tempDir, 'words.txt')]);
    });

    test('a variable value that makes a URL cannot hold a placeholder', async () => {
        vi.stubEnv('CSPELL_TEST_OUTSIDE', 'https://example.com/${env:CSPELL_TEST_INSIDE}');
        vi.stubEnv('CSPELL_TEST_INSIDE', 'inside');
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_OUTSIDE}/words.txt';
        const configFile = loader.createCSpellConfigFile(configURL, { dictionaryDefinitions: [dict({ path: file })] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(pathMessage(file, urlRule)) })]);
    });

    test('each config file that imports the same path names itself', async () => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_UNSET}/cspell.json';
        const configA = new URL('placeholders/a/cspell.json', import.meta.url);
        const configB = new URL('placeholders/b/cspell.json', import.meta.url);

        const config = await loader.mergeConfigFilesWithImports([
            loader.createCSpellConfigFile(configA, { import: [file] }),
            loader.createCSpellConfigFile(configB, { import: [file] }),
        ]);

        expect(extractImportErrors(config)).toEqual([
            { filename: toFilePathOrHref(configA), error: expectError(placeholderMessage([file], [unset], configA)) },
            { filename: toFilePathOrHref(configB), error: expectError(placeholderMessage([file], [unset], configB)) },
        ]);
    });

    test('an imported config file with such a path is rejected and named', async () => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const tempDir = await createTempFolder(import.meta.url, 'placeholders');
        const cspellJson = path.join(tempDir, 'cspell.json');
        const subJson = path.join(tempDir, 'sub.json');
        const file = '${env:CSPELL_TEST_UNSET}/words.txt';
        await fsp.writeFile(cspellJson, JSON.stringify({ import: ['./sub.json'], words: ['sample'] }));
        await fsp.writeFile(subJson, JSON.stringify({ dictionaryDefinitions: [{ name: 'words', path: file }] }));
        const loader = createConfigLoader();

        const config = await loader.readSettingsAsync(cspellJson);

        expect(extractImportErrors(config)).toEqual([
            { filename: subJson, error: expectError(placeholderMessage([file], [unset], pathToFileURL(subJson))) },
        ]);
        expect(config.words).toEqual(['sample']);
    });

    test('an import resolves after the substitution', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-import');
        await fsp.writeFile(path.join(tempDir, 'sub.json'), JSON.stringify({ words: ['imported'] }));
        vi.stubEnv('CSPELL_TEST_SET', tempDir);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { import: ['${env:CSPELL_TEST_SET}/sub.json'] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.words).toEqual(['imported']);
    });

    test('an import that is not found is named by its raw name', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'secret-value');
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}/missing.json';
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const errors = extractImportErrors(config);
        const expected = `Failed to resolve configuration file: "${file}" referenced from "${relativeToCwd(configURL)}"`;
        expect(errors).toEqual([oc({ error: expectError(expected) })]);
    });

    test('a reporter that is not found is named by its raw name', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'secret-value');
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}/reporter.js';
        const configFile = loader.createCSpellConfigFile(configURL, { reporters: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const expected = loadMessage(`Not found: "${file}"`);
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(expected) })]);
    });

    test.each`
        parentErrors
        ${false}
        ${true}
    `('an import that fails to load is reported, parent has path errors: $parentErrors', async ({ parentErrors }) => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const tempDir = await createTempFolder(import.meta.url, `import-fails-${parentErrors}`);
        const child = path.join(tempDir, 'child.json');
        await fsp.writeFile(child, JSON.stringify({ reporters: ['./missing-reporter.js'] }));
        const parentURL = pathToFileURL(path.join(tempDir, 'cspell.json'));
        const settings: CSpellUserSettings = { import: ['./child.json'] };
        if (parentErrors) settings.dictionaryDefinitions = [dict()];
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(parentURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        const childError = loadMessage('Not found: "./missing-reporter.js"', pathToFileURL(child));
        const parentError = placeholderMessage(['${env:CSPELL_TEST_UNSET}/words.txt'], [unset], parentURL);
        const expected = [oc({ error: expectError(childError) })];
        if (parentErrors) expected.push(oc({ error: expectError(parentError) }));
        expect(extractImportErrors(config)).toEqual(expected);
    });

    test('an import named the same as a substituted import keeps its own name', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-same-import');
        const plain = path.join(tempDir, 'cspell.json');
        const file = '${env:CSPELL_TEST_SET}/cspell.json';
        vi.stubEnv('CSPELL_TEST_SET', tempDir);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { import: [plain, file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        // Both names resolve to the same file, which is imported once.
        const messages = extractImportErrors(config).map((e) => e.error.message);
        expect(messages).toEqual([expect.stringContaining(`"${plain}"`)]);
    });

    test('a dictionary at the same location as a substituted one keeps its own path', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'https://example.com/dicts');
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}/words.txt';
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [
                dict({ name: 'plain', path: 'https://example.com/dicts/words.txt' }),
                dict({ name: 'substituted', path: file }),
            ],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(rawPaths(config)).toEqual([undefined, file]);
    });

    test('an import from a file URL that is not found is named by its raw name', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-file-url-import');
        vi.stubEnv('CSPELL_TEST_SET', pathToFileURL(path.join(tempDir, 'missing.json')).href);
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}';
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const errors = extractImportErrors(config);
        const expected = `Failed to resolve configuration file: "${file}" referenced from "${relativeToCwd(configURL)}"`;
        expect(errors).toEqual([oc({ error: expectError(expected) })]);
    });

    test('an import from a file URL that exists is read', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-file-url-import-found');
        const subJson = path.join(tempDir, 'sub.json');
        await fsp.writeFile(subJson, JSON.stringify({ words: ['imported'] }));
        vi.stubEnv('CSPELL_TEST_SET', pathToFileURL(subJson).href + '?x=1');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { import: ['${env:CSPELL_TEST_SET}'] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.words).toEqual(['imported']);
    });

    test('an import from a remote URL that fails to read is named by its raw name, without the cause', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-remote-import');
        const remoteURL = new URL('https://secret.example/secret-path/');
        const vfs = createVirtualFS();
        vfs.registerFileSystemProvider(createRedirectProvider('test', remoteURL, pathToFileURL(tempDir + '/')));
        vi.stubEnv('CSPELL_TEST_SET', remoteURL.href);
        const loader = createConfigLoader(vfs.fs);
        const file = '${env:CSPELL_TEST_SET}missing.json';
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const errors = extractImportErrors(config);
        expect(errors).toEqual([oc({ error: expectError(`Failed to read config file: "${file}"`) })]);
    });

    test.each`
        suffix
        ${'?x=1'}
        ${'#part'}
    `('a file URL with a query or fragment names a local file $suffix', async ({ suffix }) => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-file-url-query');
        const words = path.join(tempDir, 'words.txt');
        await fsp.writeFile(words, 'word\n');
        vi.stubEnv('CSPELL_TEST_SET', pathToFileURL(words).href + suffix);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [dict({ path: '${env:CSPELL_TEST_SET}' })],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(getDictionaryDefinitionInfo(config).map((info) => info.path)).toEqual([words]);
    });

    test('an import from a file URL with a query is named by its raw name', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-file-url-query-import');
        vi.stubEnv('CSPELL_TEST_SET', pathToFileURL(path.join(tempDir, 'missing.json')).href + '?x=1');
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}';
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const errors = extractImportErrors(config);
        const expected = `Failed to resolve configuration file: "${file}" referenced from "${relativeToCwd(configURL)}"`;
        expect(errors).toEqual([oc({ error: expectError(expected) })]);
    });

    test('an anchor in a variable value resolves', () => {
        vi.stubEnv('CSPELL_TEST_SET', '~/cspell-test-dir');
        const env = new EnvSubstitution(configURL, true);

        const defs = mapDictDefsToInternal([dict({ path: '${env:CSPELL_TEST_SET}/words.txt' })], configURL, env);

        expect(env.errors).toEqual([]);
        expect(defs.map((def) => def.path)).toEqual([path.join(os.homedir(), 'cspell-test-dir', 'words.txt')]);
    });

    test('a dictionary path that names a local file is shown as that file', async () => {
        const tempDir = await createTempFolder(import.meta.url, 'placeholders-dictionary');
        await fsp.writeFile(path.join(tempDir, 'words.txt'), 'word\n');
        vi.stubEnv('CSPELL_TEST_SET', tempDir);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [dict({ path: '${env:CSPELL_TEST_SET}/words.txt' })],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(rawPaths(config)).toEqual([undefined]);
        expect(getDictionaryDefinitionInfo(config).map((info) => info.path)).toEqual([path.join(tempDir, 'words.txt')]);
    });

    test.each`
        dictionary                                                                                     | file
        ${{ path: '${env:CSPELL_TEST_SET}/missing.txt' }}                                              | ${'${env:CSPELL_TEST_SET}/missing.txt'}
        ${{ path: '${env:CSPELL_TEST_SET}/words.txt', btrie: '${env:CSPELL_TEST_SET}/missing.btrie' }} | ${'${env:CSPELL_TEST_SET}/missing.btrie'}
        ${{ path: '${env:CSPELL_TEST_SET}', file: 'missing.txt' }}                                     | ${'${env:CSPELL_TEST_SET}/missing.txt'}
    `(
        'a dictionary path that names a missing local file rejects the config file $file',
        async ({ dictionary, file }) => {
            const tempDir = await createTempFolder(import.meta.url, 'placeholders-dictionary-missing');
            await fsp.writeFile(path.join(tempDir, 'words.txt'), 'word\n');
            vi.stubEnv('CSPELL_TEST_SET', tempDir);
            const loader = createConfigLoader();
            const configFile = loader.createCSpellConfigFile(configURL, {
                words: ['sample'],
                dictionaryDefinitions: [{ name: 'words', ...dictionary }],
            });

            const config = await loader.mergeConfigFileWithImports(configFile);

            expect(extractImportErrors(config)).toEqual([oc({ error: expectError(pathMessage(file, 'not found')) })]);
            expect(config.words).toBeUndefined();
        },
    );

    test('a missing local file is reported with the other paths that fail', async () => {
        vi.stubEnv('CSPELL_TEST_SET', 'secret-value');
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const loader = createConfigLoader();
        const missing = '${env:CSPELL_TEST_SET}/missing.txt';
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [dict({ name: 'missing', path: missing }), dict()],
            reporters: ['./nowhere/reporter.mjs'],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        const messages = extractImportErrors(config).map((e) => e.error.message);
        expect(messages).toEqual([
            [
                placeholderMessage(['${env:CSPELL_TEST_UNSET}/words.txt'], [unset]),
                pathMessage(missing, 'not found'),
                loadMessage('Not found: "./nowhere/reporter.mjs"'),
            ].join('\n\n'),
        ]);
        expect(messages.join('\n')).not.toContain('secret');
    });

    test.each`
        method
        ${'readConfigFile'}
        ${'readSettingsAsync'}
    `('a config file specified directly gets no substitution $method', async ({ method }) => {
        vi.stubEnv('CSPELL_TEST_SET', path.dirname(fileURLToPath(configURL)));
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_SET}/cspell.json';
        const expected = `Failed to resolve configuration file: "${file}" referenced from "${relativeToCwd(cwdURL())}"`;

        const result =
            method === 'readConfigFile'
                ? await loader.readConfigFile(file)
                : extractImportErrors(await loader.readSettingsAsync(file))[0]?.error;

        expect(result).toEqual(oc({ message: expect.stringContaining(expected) }));
    });

    describe('substitution disabled', () => {
        test.each`
            context                       | trusted  | replaced
            ${{}}                         | ${true}  | ${true}
            ${{ envSubstitution: true }}  | ${true}  | ${true}
            ${{ envSubstitution: false }} | ${true}  | ${false}
            ${{}}                         | ${false} | ${false}
            ${{ envSubstitution: true }}  | ${false} | ${false}
        `('$context trusted: $trusted replaces: $replaced', async ({ context, trusted, replaced }) => {
            const tempDir = await createTempFolder(import.meta.url, `env-disabled-${trusted}-${replaced}`);
            await fsp.writeFile(path.join(tempDir, 'sub.json'), JSON.stringify({ words: ['imported'] }));
            vi.stubEnv('CSPELL_TEST_SET', tempDir);
            const loader = createConfigLoader(undefined, context);
            loader.setIsTrusted(trusted);
            const file = '${env:CSPELL_TEST_SET}/sub.json';
            const configFile = loader.createCSpellConfigFile(configURL, { import: [file], ignoreWords: ['kept'] });

            const config = await loader.mergeConfigFileWithImports(configFile);

            expect(config.ignoreWords).toEqual(replaced ? ['kept'] : undefined);
            expect(config.words).toEqual(replaced ? ['imported'] : undefined);
            expect(extractImportErrors(config).map((e) => e.error.message)).toEqual(
                replaced ? [] : [expect.stringContaining('"${env:CSPELL_TEST_SET}" - no access')],
            );
        });

        test.each`
            file
            ${'${env:CSPELL_TEST_SET}'}
            ${'${env:CSPELL_TEST_SET}/a.json'}
            ${'./${env:CSPELL_TEST_SET}.json'}
            ${'~/${env:CSPELL_TEST_SET}.json'}
            ${'//example.com/${env:CSPELL_TEST_SET}.json'}
            ${'\\\\example.com\\${env:CSPELL_TEST_SET}.json'}
            ${'https://example.com/${env:CSPELL_TEST_SET}.json'}
            ${'https://${env:CSPELL_TEST_SET}/a.json'}
        `('$file rejects the config file and is never looked up', async ({ file }) => {
            vi.stubEnv('CSPELL_TEST_SET', 'https://secret.example/value');
            const vfs = createVirtualFS();
            const stat = vi.spyOn(vfs.fs, 'stat');
            const readFile = vi.spyOn(vfs.fs, 'readFile');
            const loader = createConfigLoader(vfs.fs, { envSubstitution: false });

            for (const settings of [
                { import: [file] },
                { reporters: [file] },
                { dictionaryDefinitions: [dict({ path: file })] },
                { dictionaryDefinitions: [dict({ path: './words.txt', btrie: file })] },
            ]) {
                const configFile = loader.createCSpellConfigFile(configURL, { ...settings, words: ['dropped'] });
                const config = await loader.mergeConfigFileWithImports(configFile);
                expect(config.words).toBeUndefined();
                expect(extractImportErrors(config).map((e) => e.error.message)).toEqual([
                    expect.stringContaining(`"${file}"`),
                ]);
            }

            const urls = [...stat.mock.calls, ...readFile.mock.calls].map(([url]) => decodeURI(url.toString()));
            expect(urls.filter((url) => /CSPELL_TEST_SET|secret/.test(url))).toEqual([]);
        });

        test('the other placeholders are still replaced', async () => {
            const loader = createConfigLoader(undefined, { envSubstitution: false });
            loader.setIsTrusted(false);
            const paths = ['~/words.txt', '${userHome}/words.txt', '${cwd}/words.txt', '.${pathSeparator}words.txt'];
            const configFile = loader.createCSpellConfigFile(configURL, {
                dictionaryDefinitions: paths.map((path) => dict({ path })),
            });

            const config = await loader.mergeConfigFileWithImports(configFile);

            const home = path.join(os.homedir(), 'words.txt');
            expect(config.dictionaryDefinitions?.map((def) => def.path)).toEqual([
                home,
                home,
                path.resolve('words.txt'),
                fileURLToPath(new URL('words.txt', configURL)),
            ]);
        });

        test('changing the setting clears the cached config files', async () => {
            vi.stubEnv('CSPELL_TEST_SET', 'words');
            const tempDir = await createTempFolder(import.meta.url, 'env-disabled-cache');
            const filename = path.join(tempDir, 'cspell.json');
            await fsp.writeFile(path.join(tempDir, 'words.txt'), 'sample\n');
            const definition = dict({ path: './${env:CSPELL_TEST_SET}.txt' });
            await fsp.writeFile(filename, JSON.stringify({ dictionaryDefinitions: [definition] }));
            const loader = createConfigLoader();
            expect(await dictPath()).toBe(path.join(tempDir, 'words.txt'));

            loader.setContext({ envSubstitution: false });
            expect(await dictPath()).toBeUndefined();

            loader.setContext({});
            expect(await dictPath()).toBe(path.join(tempDir, 'words.txt'));

            async function dictPath(): Promise<string | undefined> {
                const settings = await loader.readSettingsAsync(filename);
                return settings.dictionaryDefinitions?.[0].path;
            }
        });
    });

    function dict(def: Partial<DictionaryDefinitionPreferred> = {}): DictionaryDefinition {
        return { name: 'words', path: '${env:CSPELL_TEST_UNSET}/words.txt', ...def };
    }

    function rawPaths(config: CSpellSettingsInternal): (string | undefined)[] | undefined {
        return config.dictionaryDefinitions?.map((def) => (def as DictionaryFileDefinitionInternal).__rawPath);
    }

    function pathMessage(file: string, reason: string, config: URL = configURL): string {
        return `Failed to resolve paths in "${relativeToCwd(config)}":\n- "${file}" - ${reason}`;
    }

    function loadMessage(reason: string, config: URL = configURL): string {
        return `Failed to load "${relativeToCwd(config)}":\n- ${reason}`;
    }

    function placeholderMessage(files: string[], issues: string[], config: URL = configURL): string {
        return [
            `Failed to resolve placeholders in "${relativeToCwd(config)}", in the following paths:`,
            ...files.map((file) => `- "${file}"`),
            '',
            'Failed to resolve placeholders:',
            ...issues.map((issue) => `- ${issue}`),
        ].join('\n');
    }
});

describe('Validate assumptions', () => {
    test('That all config extensions can be found.', () => {
        expect(new Set(defaultExtensionsAll)).toEqual(new Set(supportedExtensions));
    });
});

describe('Validate PnP zero trust', () => {
    beforeEach(() => {
        mockedLogError.mockClear();
        mockedLogWarning.mockClear();
    });

    test.each`
        file             | relativeTo
        ${'cspell.json'} | ${s('trust/')}
    `('readConfigFile bad pnp.cjs $file $relativeTo', async ({ file, relativeTo }) => {
        const loader = createConfigLoader();
        loader.setIsTrusted(true);
        const config = await loader.readSettingsAsync(file, relativeTo);
        const warning =
            'Warning: cspell is running in a PnP environment but the configuration file is not trusted. PnP support should be disabled.';
        expect(extractImportErrors(config)).toEqual([oc({ error: oc({ message: expect.stringContaining(warning) }) })]);

        const url = toFileUrl(path.resolve(relativeTo, file));
        expect(loader.isTrustedUrl(url)).toBe(true);
        expect(loader.isTrustedUrl(new URL('pnp.js', url))).toBe(true);
    });

    test.each`
        file             | relativeTo
        ${'cspell.json'} | ${s('trust/')}
    `('readConfigFile no-trust $file $relativeTo', async ({ file, relativeTo }) => {
        const loader = createConfigLoader();
        loader.setIsTrusted(false);
        const cfg = await loader.readSettingsAsync(file, relativeTo);
        expect(cfg).toEqual(oc({ name: 'trust/cspell.json', version: '0.2', usePnP: true }));

        const url = toFileUrl(path.resolve(relativeTo, file));
        expect(loader.isTrustedUrl(url)).toBe(true);
        expect(loader.isTrustedUrl(new URL('pnp.js', url))).toBe(false);
    });

    test.each`
        context                    | trusted  | loads
        ${{}}                      | ${true}  | ${true}
        ${{ loadPnPFiles: true }}  | ${true}  | ${true}
        ${{ loadPnPFiles: false }} | ${true}  | ${false}
        ${{ loadPnPFiles: true }}  | ${false} | ${false}
    `('$context trusted: $trusted loads the PnP file: $loads', async ({ context, trusted, loads }) => {
        const loader = createConfigLoader(undefined, context);
        loader.setIsTrusted(trusted);
        // Loading this project's PnP file is an error.
        const config = await loader.readSettingsAsync('cspell.json', s('trust/'));
        expect(extractImportErrors(config)).toHaveLength(loads ? 1 : 0);
    });

    test('changing loadPnPFiles clears the cached config files', async () => {
        const loader = createConfigLoader(undefined, { loadPnPFiles: false });
        const read = async () => extractImportErrors(await loader.readSettingsAsync('cspell.json', s('trust/')));
        expect(await read()).toHaveLength(0);
        loader.setContext({});
        expect(await read()).toHaveLength(1);
    });
});

/**
 * Resolve relative to src/lib
 */
function rSrcLib(...parts: string[]): string {
    return path.resolve(rp('src/lib'), ...parts);
}

/**
 * Resolve relative to CSpellLib Root
 */
function rp(...parts: string[]): string {
    return path.resolve(rootCspellLib, ...parts);
}

/**
 * Resolve relative to Repo Root
 */
function rr(...parts: string[]): string {
    return path.resolve(pathRepoRoot, ...parts);
}

function s(filename: string): string {
    return rSample(filename);
}

/**
 * Resolve sample file
 */
function rSample(file: string) {
    return path.resolve(samplesDir, file);
}

function rSampleURL(file: string) {
    return resolveFileWithURL(file, pathPackageSamplesURL);
}

function sURL(file: string) {
    return rSampleURL(file);
}

function rel(file: string, relativeTo: string) {
    return path.relative(relativeTo, file);
}

const rawSampleSettings: CSpellUserSettings = {
    language: 'en',
    languageId: 'plaintext',
    ignorePaths: ['node_modules'],
    overrides: [
        {
            filename: '**/*.ts',
            languageId: 'typescript',
        },
        {
            filename: '**/*.lex',
            languageId: 'lex',
        },
        {
            filename: '**/NL/*.txt',
            language: 'en,nl',
        },
    ],
};

const rawSampleSettingsV1: CSpellUserSettings = { ...rawSampleSettings, version: '0.1' };
const srcSampleSettingsFilename = rp('src/test/cspell.json');
const sampleSettings = await createConfig(srcSampleSettingsFilename, rawSampleSettings);
const sampleSettingsV1 = await createConfig(srcSampleSettingsFilename, rawSampleSettingsV1);

function cf(filename: string | URL, settings: CSpellUserSettings): CSpellConfigFile {
    const loader = getDefaultConfigLoader();
    return loader.createCSpellConfigFile(filename, settings);
}

function createConfig(filename: string, settings: CSpellUserSettings): Promise<CSpellUserSettings> {
    const loader = getDefaultConfigLoader();
    return loader.mergeConfigFileWithImports(cf(toFileUrl(filename), settings), {});
}

function cc(settings: CSpellUserSettings, filename: string) {
    return createConfig(filename, settings);
}

interface UriComponents {
    scheme: string;
    authority: string;
    path: string;
    query: string;
    fragment: string;
}

function cUrl(url: string | URL, replaceWith: Partial<UriComponents>): URL {
    const uri = URI.parse(toFileUrl(url).href).with(replaceWith);

    return new URL(uri.toString());
}

function cfg(
    filename: string | ImportFileRefWithError | URL,
    values: CSpellSettingsWithSourceTrace | { __importRef?: undefined } = {},
): CSpellSettingsWithSourceTrace {
    const __importRef = importFileRef(filename);
    return {
        __importRef,
        ...values,
    } as CSpellSettingsWithSourceTrace;
}

/**
 * Create an ImportFileRef that has an `error` field.
 */
function importFileRef(filenameOrRef: string | ImportFileRef | ImportFileRefWithError | URL): ImportFileRef {
    const { filename, error } = iRef(filenameOrRef);
    return { filename, error };
}

/**
 * Create an ImportFileRef with an optional `error` field.
 */
function iRef(filenameOrRef: string | ImportFileRef | ImportFileRefWithError | URL): ImportFileRef {
    filenameOrRef = filenameOrRef instanceof URL ? toFilePathOrHref(filenameOrRef) : filenameOrRef;
    return typeof filenameOrRef === 'string' ? { filename: filenameOrRef } : filenameOrRef;
}

// cspell:ignore unstub zqxword
