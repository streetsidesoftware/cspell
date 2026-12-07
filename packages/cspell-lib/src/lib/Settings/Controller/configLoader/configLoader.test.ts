import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { CSpellSettingsWithSourceTrace, CSpellUserSettings, ImportFileRef } from '@cspell/cspell-types';
import { CSpellConfigFile, CSpellConfigFileInMemory } from 'cspell-config-lib';
import { createRedirectProvider, createVirtualFS, getDefaultVirtualFs } from 'cspell-io';
import { afterEach, assert, beforeEach, describe, expect, test, vi } from 'vitest';
import { URI } from 'vscode-uri';

import { createTempFolder } from '../../../../test-util/index.mjs';
import {
    pathPackageRoot,
    pathPackageSamples,
    pathPackageSamplesURL,
    pathRepoRoot,
    pathRepoRootURL,
    pathRepoTestFixtures,
    pathRepoTestFixturesURL,
} from '../../../../test-util/test.locations.js';
import { logError, logWarning } from '../../../util/logger.js';
import {
    cwdURL,
    relativeToCwd,
    resolveFileWithURL,
    toFileDirURL,
    toFilePathOrHref,
    toFileUrl,
} from '../../../util/url.js';
import { currentSettingsFileVersion, defaultConfigFileModuleRef, ENV_CSPELL_GLOB_ROOT } from '../../constants.js';
import type { ImportFileRefWithError } from '../../CSpellSettingsServer.js';
import { extractDependencies, getSources, mergeSettings } from '../../CSpellSettingsServer.js';
import { _defaultSettings, getDefaultBundledSettingsAsync } from '../../DefaultSettings.js';
import {
    __testing__ as __configLoader_testing__,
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
    getDefaultConfigLoader,
    getGlobalSettings,
    getGlobalSettingsAsync,
    loadConfig,
    readConfigFile,
    readRawSettings,
    searchForConfig,
} from './defaultConfigLoader.js';
import { extractImportErrors, extractImports } from './extractImportErrors.js';
import { readSettings } from './readSettings.js';
import { readSettingsFiles } from './readSettingsFiles.js';

const { validateRawConfigVersion, resolveGlobRoot } = __configLoader_testing__;

const rootCspellLib = path.join(pathPackageRoot, '.');
const root = pathRepoRoot;
const samplesDir = pathPackageSamples;
const samplesSrc = path.join(samplesDir, 'src');
const testFixtures = pathRepoTestFixtures;

const urlIssues = new URL('issues/', pathRepoTestFixturesURL);

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const sm = (s: string | RegExp) => expect.stringMatching(s);

function expectError(err: string | Error) {
    const message = typeof err === 'string' ? err : err.message;
    return expect.objectContaining({ message });
}

vi.mock('../../../util/logger');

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

    test('makes sure global settings is an object', async () => {
        const settings = getGlobalSettings();
        expect(await getGlobalSettingsAsync()).toBe(settings);
        expect(Object.keys(settings)).not.toHaveLength(0);
        const merged = mergeSettings(await getDefaultBundledSettingsAsync(), await getGlobalSettingsAsync());
        expect(Object.keys(merged)).not.toHaveLength(0);
    });

    test('verify clearing the file cache works', async () => {
        mergeSettings(await getDefaultBundledSettingsAsync(), await getGlobalSettingsAsync());
        expect(getCachedFileSize()).toBeGreaterThan(0);
        clearCachedSettingsFiles();
        expect(getCachedFileSize()).toBe(0);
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
    beforeEach(() => {
        delete process.env[ENV_CSPELL_GLOB_ROOT];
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

    test('Using ENV_CSPELL_GLOB_ROOT', async () => {
        process.env[ENV_CSPELL_GLOB_ROOT] = path.dirname(srcSampleSettingsFilename);
        const settingsV = await cc(rawSampleSettings, srcSampleSettingsFilename);
        const settingsV1 = await cc(rawSampleSettingsV1, srcSampleSettingsFilename);

        expect(settingsV).toEqual(sampleSettings);
        expect(settingsV1).not.toEqual(sampleSettingsV1);

        delete settingsV1.version;
        const { version: _, ...sample } = sampleSettings;
        expect(settingsV1).toEqual(sample);
    });

    test('Using ENV_CSPELL_GLOB_ROOT as without shared hierarchy', async () => {
        process.env[ENV_CSPELL_GLOB_ROOT] = rp('samples');
        const settingsV = await cc(rawSampleSettings, srcSampleSettingsFilename);
        const settingsV1 = await cc(rawSampleSettingsV1, srcSampleSettingsFilename);

        expect(settingsV.version).toEqual(currentSettingsFileVersion);

        expect(settingsV1).toEqual(oc({ version: '0.1' }));
        expect(settingsV).not.toEqual(sampleSettings);
        expect(settingsV1).not.toEqual(sampleSettingsV1);

        delete settingsV1.version;
        delete settingsV.version;
        expect(settingsV1).toEqual(settingsV);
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
        reporters                             | line
        ${['./reporter.js']}                  | ${'Reporter "./reporter.js", referenced by "{dir}/cspell.json": not found'}
        ${['./reporter.js', './reporter.js']} | ${'Reporter "./reporter.js", referenced by "{dir}/cspell.json": not found'}
        ${['cspell-missing-reporter']}        | ${'Reporter "cspell-missing-reporter", referenced by "{dir}/cspell.json": not found'}
        ${[{}]}                               | ${'Reporter entry {} in "{dir}/cspell.json": must name "default" or a reporter\'s package name or path'}
        ${['default', [{}]]}                  | ${'Reporter entry [{}] in "{dir}/cspell.json": must name "default" or a reporter\'s package name or path'}
        ${[null]}                             | ${'Reporter entry null in "{dir}/cspell.json": must name "default" or a reporter\'s package name or path'}
        ${['']}                               | ${'Reporter entry "" in "{dir}/cspell.json": must name "default" or a reporter\'s package name or path'}
        ${[['']]}                             | ${'Reporter entry [""] in "{dir}/cspell.json": must name "default" or a reporter\'s package name or path'}
    `('a reporter that cannot be used is an error $reporters', async ({ reporters, line }) => {
        const file = rSrcLib('cspell.json');

        const config = await cc({ reporters }, file);

        const message = line.replaceAll('{dir}', relativeToCwd(rSrcLib('.')));
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(message) })]);
        expect(config.reporters).toEqual(reporters.filter((reporter: unknown) => reporter === 'default'));
    });

    test.each`
        reporters
        ${'default'}
        ${{}}
    `('reporters that is not an array is an error $reporters', async ({ reporters }) => {
        const config = await cc({ reporters }, rSrcLib('cspell.json'));

        const configName = `${relativeToCwd(rSrcLib('.'))}/cspell.json`;
        const message = `Invalid reporters configuration in "${configName}": expected an array of reporters`;
        expect(extractImportErrors(config)).toEqual([oc({ error: expectError(message) })]);
        expect(config.reporters).toBeUndefined();
    });

    test.each`
        reporters            | expected
        ${null}              | ${undefined}
        ${[['default', {}]]} | ${[['default', {}]]}
    `('reporters $reporters is not an error', async ({ reporters, expected }) => {
        const config = await cc({ reporters }, rSrcLib('cspell.json'));

        expect(extractImportErrors(config)).toEqual([]);
        expect(config.reporters).toEqual(expected);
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
        return readError(filename, `Failed to resolve configuration file: "${filename}" referenced by "./"`);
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
        expect(extractImports(settings)).toEqual(expectedImports);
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

    // Needs the Yarn test projects to be installed first: `pnpm run setup-yarn`.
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
        await expect(loader.mergeConfigFileWithImports(configFile)).rejects.toThrow(
            'Invalid virtual file URL: ' + dataUrl,
        );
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

describe('environment variables in config paths', () => {
    const configURL = new URL('env/cspell.json', import.meta.url);
    const configName = relativeToCwd(configURL);
    const dictPath = '${env:CSPELL_TEST_DIR}/words.txt';

    beforeEach(() => {
        mockedLogWarning.mockClear();
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test.each`
        settings                                                       | label                   | file
        ${{ import: ['${env:CSPELL_TEST_DIR}/cspell.json'] }}          | ${'Configuration file'} | ${'${env:CSPELL_TEST_DIR}/cspell.json'}
        ${{ reporters: ['${env:CSPELL_TEST_DIR}/reporter.js'] }}       | ${'Reporter'}           | ${'${env:CSPELL_TEST_DIR}/reporter.js'}
        ${{ reporters: [['${env:CSPELL_TEST_DIR}/reporter.js', {}]] }} | ${'Reporter'}           | ${'${env:CSPELL_TEST_DIR}/reporter.js'}
    `('an unset variable is an error $settings', async ({ settings, label, file }) => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({ error: expectError(pathMessage(label, file, 'environment variable "CSPELL_TEST_DIR" is not set')) }),
        ]);
    });

    test.each`
        settings
        ${{ dictionaryDefinitions: [{ name: 'words', path: dictPath }] }}
        ${{ languageSettings: [{ languageId: 'markdown', dictionaryDefinitions: [{ name: 'words', path: dictPath }] }] }}
        ${{ overrides: [{ filename: '*.md', dictionaryDefinitions: [{ name: 'words', path: dictPath }] }] }}
    `('an unset variable in a dictionary path is a warning $settings', async ({ settings }) => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(mockedLogWarning.mock.calls).toEqual([
            [pathMessage('Dictionary "words" file', dictPath, 'environment variable "CSPELL_TEST_DIR" is not set')],
        ]);
        expect(config.dictionaryDefinitions?.map((def) => def.name)).toEqual(
            settings.dictionaryDefinitions ? ['words'] : undefined,
        );
    });

    test('a path with an unset variable is not a dependency', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            import: ['${env:CSPELL_TEST_DIR}/cspell.json'],
            dictionaries: ['words'],
            dictionaryDefinitions: [{ name: 'words', path: dictPath }],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractDependencies(config)).toEqual({ configFiles: [], dictionaryFiles: [] });
    });

    test.each`
        settings                                                 | label                   | file
        ${{ import: ['${env:CSPELL_TEST_DIR}/cspell.json'] }}    | ${'Configuration file'} | ${'${env:CSPELL_TEST_DIR}/cspell.json'}
        ${{ reporters: ['${env:CSPELL_TEST_DIR}/reporter.js'] }} | ${'Reporter'}           | ${'${env:CSPELL_TEST_DIR}/reporter.js'}
    `('a variable Deno does not allow reading is an error $settings', async ({ settings, label, file }) => {
        vi.stubEnv('CSPELL_TEST_DIR', 'dir');
        vi.stubGlobal('Deno', { permissions: { querySync: () => ({ state: 'prompt' }) } });
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(pathMessage(label, file, 'no access to environment variable "CSPELL_TEST_DIR"')),
            }),
        ]);
    });

    test.each`
        file
        ${'${env:CSPELL_TEST_A}/${env:CSPELL_TEST_B}/cspell.json'}
        ${'~/${env:CSPELL_TEST_B}/cspell.json'}
    `('an error shows the path as written, not the values filled in $file', async ({ file }) => {
        vi.stubEnv('CSPELL_TEST_A', 'secret-value');
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(
                    pathMessage('Configuration file', file, 'environment variable "CSPELL_TEST_B" is not set'),
                ),
            }),
        ]);
    });

    test.each`
        file                                                       | value
        ${'${env:CSPELL_TEST_A}/cspell.json'}                      | ${'file://secret host'}
        ${'${env:CSPELL_TEST_A}/${env:CSPELL_TEST_B}/cspell.json'} | ${'secret-value'}
        ${'${env:CSPELL_TEST_A}/missing.json'}                     | ${'secret-value'}
    `('readConfigFile names the file as given, not the values filled in $file', async ({ file, value }) => {
        vi.stubEnv('CSPELL_TEST_A', value);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();

        const error = await loader.readConfigFile(file, configURL);

        assert(error instanceof Error);
        expect(error.message.split('\n')[0]).toBe(`Failed to read config file: "${file}"`);
        expect(error.message).not.toContain('secret');
    });

    test('an error names every unset variable in a file once', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_A}/${env:CSPELL_TEST_B}/${env:CSPELL_TEST_A}/cspell.json';
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(
                    pathMessage(
                        'Configuration file',
                        file,
                        'environment variables "CSPELL_TEST_A" and "CSPELL_TEST_B" are not set',
                    ),
                ),
            }),
        ]);
    });

    test('an error names each reporter on a line of its own', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const reporters = ['${env:CSPELL_TEST_A}/reporter.js', '${env:CSPELL_TEST_B}/reporter.js'];
        const configFile = loader.createCSpellConfigFile(configURL, { reporters });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(
                    [
                        pathMessage('Reporter', reporters[0], 'environment variable "CSPELL_TEST_A" is not set'),
                        pathMessage('Reporter', reporters[1], 'environment variable "CSPELL_TEST_B" is not set'),
                    ].join('\n'),
                ),
            }),
        ]);
    });

    test('a warning names each file of a dictionary on a line of its own', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const wordsPath = '${env:CSPELL_TEST_A}/words.txt';
        const btrie = '${env:CSPELL_TEST_B}/words.btrie';
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: wordsPath, btrie }],
        });

        await loader.mergeConfigFileWithImports(configFile);

        expect(mockedLogWarning.mock.calls).toEqual([
            [
                [
                    pathMessage(
                        'Dictionary "words" file',
                        wordsPath,
                        'environment variable "CSPELL_TEST_A" is not set',
                    ),
                    pathMessage('Dictionary "words" file', btrie, 'environment variable "CSPELL_TEST_B" is not set'),
                ].join('\n'),
            ],
        ]);
    });

    test('each dictionary gets a warning of its own', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'a', path: '${env:CSPELL_TEST_A}/a.txt' }],
            overrides: [
                {
                    filename: '*.md',
                    dictionaryDefinitions: [
                        { name: 'b', path: '${env:CSPELL_TEST_B}/b.txt' },
                        { name: 'c', path: '${env:CSPELL_TEST_A}/c.txt' },
                    ],
                },
            ],
        });

        await loader.mergeConfigFileWithImports(configFile);

        expect(mockedLogWarning.mock.calls).toEqual([
            [
                pathMessage(
                    'Dictionary "a" file',
                    '${env:CSPELL_TEST_A}/a.txt',
                    'environment variable "CSPELL_TEST_A" is not set',
                ),
            ],
            [
                pathMessage(
                    'Dictionary "b" file',
                    '${env:CSPELL_TEST_B}/b.txt',
                    'environment variable "CSPELL_TEST_B" is not set',
                ),
            ],
            [
                pathMessage(
                    'Dictionary "c" file',
                    '${env:CSPELL_TEST_A}/c.txt',
                    'environment variable "CSPELL_TEST_A" is not set',
                ),
            ],
        ]);
    });

    test('dictionary paths warn and reporters fail, each naming only its own variables', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'a', path: '${env:CSPELL_TEST_A}/a.txt' }],
            reporters: ['${env:CSPELL_TEST_B}/reporter.js'],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(
                    pathMessage(
                        'Reporter',
                        '${env:CSPELL_TEST_B}/reporter.js',
                        'environment variable "CSPELL_TEST_B" is not set',
                    ),
                ),
            }),
        ]);
        expect(mockedLogWarning.mock.calls).toEqual([
            [
                pathMessage(
                    'Dictionary "a" file',
                    '${env:CSPELL_TEST_A}/a.txt',
                    'environment variable "CSPELL_TEST_A" is not set',
                ),
            ],
        ]);
    });

    test('a config that is merged twice warns once', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: dictPath }],
        });

        // Different PnP settings miss the merge cache, so the config is merged again.
        await loader.mergeConfigFileWithImports(configFile, undefined);
        await loader.mergeConfigFileWithImports(configFile, {});

        expect(mockedLogWarning).toHaveBeenCalledTimes(1);
    });

    test('another config at the same location warns about its own dictionary paths', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', undefined);
        const loader = createConfigLoader();
        const configA = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: '${env:CSPELL_TEST_A}/words.txt' }],
        });
        const configB = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: '${env:CSPELL_TEST_B}/words.txt' }],
        });

        await loader.mergeConfigFileWithImports(configA);
        await loader.mergeConfigFileWithImports(configB);

        expect(mockedLogWarning.mock.calls).toEqual([
            [
                pathMessage(
                    'Dictionary "words" file',
                    '${env:CSPELL_TEST_A}/words.txt',
                    'environment variable "CSPELL_TEST_A" is not set',
                ),
            ],
            [
                pathMessage(
                    'Dictionary "words" file',
                    '${env:CSPELL_TEST_B}/words.txt',
                    'environment variable "CSPELL_TEST_B" is not set',
                ),
            ],
        ]);
    });

    test.each`
        settings                                                 | label                   | file
        ${{ import: ['https://bad host/cspell.json'] }}          | ${'Configuration file'} | ${'https://bad host/cspell.json'}
        ${{ import: ['${env:CSPELL_TEST_DIR}/cspell.json'] }}    | ${'Configuration file'} | ${'${env:CSPELL_TEST_DIR}/cspell.json'}
        ${{ reporters: ['https://bad host/reporter.js'] }}       | ${'Reporter'}           | ${'https://bad host/reporter.js'}
        ${{ reporters: ['${env:CSPELL_TEST_DIR}/reporter.js'] }} | ${'Reporter'}           | ${'${env:CSPELL_TEST_DIR}/reporter.js'}
    `('a URL that is not valid is an error $settings', async ({ settings, label, file }) => {
        vi.stubEnv('CSPELL_TEST_DIR', 'file://bad host');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({ error: expectError(pathMessage(label, file, 'not a valid URL')) }),
        ]);
    });

    test('an unset variable in the host of a reporter URL names only the variable', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const file = 'https://${env:CSPELL_TEST_DIR}/reporter.js';
        const configFile = loader.createCSpellConfigFile(configURL, { reporters: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(pathMessage('Reporter', file, 'environment variable "CSPELL_TEST_DIR" is not set')),
            }),
        ]);
    });

    test.each`
        file                                          | problem
        ${'https://bad host/words.txt'}               | ${'not a valid URL'}
        ${'https://${env:CSPELL_TEST_DIR}/words.txt'} | ${'environment variable "CSPELL_TEST_DIR" is not set'}
    `('a dictionary URL that is not valid is a warning $file', async ({ file, problem }) => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: file }],
        });

        await loader.mergeConfigFileWithImports(configFile);

        expect(mockedLogWarning.mock.calls).toEqual([[pathMessage('Dictionary "words" file', file, problem)]]);
    });

    test.each`
        badFirst
        ${true}
        ${false}
    `(
        'an import with an error leaves another import of the same file alone, bad first: $badFirst',
        async ({ badFirst }) => {
            vi.stubEnv('CSPELL_TEST_DIR', undefined);
            const loader = createConfigLoader();
            const target = 'cspell.relative-glob-root.json';
            // Filled in without the unset variable, the `..` would lead back to the target.
            const badImport = samplesDir + '/${env:CSPELL_TEST_DIR}/../' + target;
            const bad = loader.createCSpellConfigFile(configURL, { import: [badImport] });
            const valid = loader.createCSpellConfigFile(new URL('valid/cspell.json', configURL), {
                import: [path.join(samplesDir, target)],
            });

            const first = await loader.mergeConfigFileWithImports(badFirst ? bad : valid);
            const second = await loader.mergeConfigFileWithImports(badFirst ? valid : bad);
            const [badConfig, validConfig] = badFirst ? [first, second] : [second, first];

            expect(extractImportErrors(badConfig)).toEqual([
                oc({
                    error: expectError(
                        pathMessage(
                            'Configuration file',
                            badImport,
                            'environment variable "CSPELL_TEST_DIR" is not set',
                        ),
                    ),
                }),
            ]);
            expect(extractImportErrors(validConfig)).toEqual([]);
        },
    );

    test('names each reason on a line of its own', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        vi.stubEnv('CSPELL_TEST_B', 'dir');
        const querySync = (descriptor: { variable: string }) => ({
            state: descriptor.variable === 'CSPELL_TEST_B' ? 'prompt' : 'granted',
        });
        vi.stubGlobal('Deno', { permissions: { querySync } });
        const loader = createConfigLoader();
        const file = '${env:CSPELL_TEST_A}/${env:CSPELL_TEST_B}/cspell.json';
        const configFile = loader.createCSpellConfigFile(configURL, { import: [file] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(
                    [
                        pathMessage('Configuration file', file, 'environment variable "CSPELL_TEST_A" is not set'),
                        pathMessage('Configuration file', file, 'no access to environment variable "CSPELL_TEST_B"'),
                    ].join('\n'),
                ),
            }),
        ]);
    });

    test('each config that imports the same path is named in its own error', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const settings = { import: ['${env:CSPELL_TEST_DIR}/cspell.json'] };
        const urlA = new URL('env/a/cspell.json', import.meta.url);
        const urlB = new URL('env/b/cspell.json', import.meta.url);

        const configA = await loader.mergeConfigFileWithImports(loader.createCSpellConfigFile(urlA, settings));
        const configB = await loader.mergeConfigFileWithImports(loader.createCSpellConfigFile(urlB, settings));

        expect(extractImportErrors(configA)).toEqual([oc({ error: expectError(unsetMessage(urlA)) })]);
        expect(extractImportErrors(configB)).toEqual([oc({ error: expectError(unsetMessage(urlB)) })]);

        function unsetMessage(url: URL): string {
            return `Configuration file "${settings.import[0]}", referenced by "${relativeToCwd(url)}": environment variable "CSPELL_TEST_DIR" is not set`;
        }
    });

    test('a variable set to an empty string is replaced by nothing', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', '');
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            dictionaryDefinitions: [{ name: 'words', path: './words${env:CSPELL_TEST_DIR}.txt' }],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([]);
        expect(mockedLogWarning).not.toHaveBeenCalled();
        expect(config.dictionaryDefinitions).toEqual([oc({ path: fileURLToPath(new URL('words.txt', configURL)) })]);
    });

    test('an error lists each reporter that is left out, in order', async () => {
        vi.stubEnv('CSPELL_TEST_A', undefined);
        const loader = createConfigLoader();
        const envReporter = '${env:CSPELL_TEST_A}/reporter.js';
        const settings = {
            reporters: ['default', {}, './missing.js', envReporter, './missing.js'],
        } as CSpellUserSettings;
        const configFile = loader.createCSpellConfigFile(configURL, settings);

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(config.reporters).toEqual(['default']);
        expect(extractImportErrors(config)).toEqual([
            oc({
                error: expectError(
                    [
                        `Reporter entry {} in "${configName}": must name "default" or a reporter's package name or path`,
                        `Reporter "./missing.js", referenced by "${configName}": not found`,
                        pathMessage('Reporter', envReporter, 'environment variable "CSPELL_TEST_A" is not set'),
                    ].join('\n'),
                ),
            }),
        ]);
    });

    test('a reporter that is not found is shown as written', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', path.dirname(fileURLToPath(configURL)));
        const loader = createConfigLoader();
        const reporter = '${env:CSPELL_TEST_DIR}/reporter.js';
        const configFile = loader.createCSpellConfigFile(configURL, { reporters: [reporter] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({ error: expectError(`Reporter "${reporter}", referenced by "${configName}": not found`) }),
        ]);
    });

    test.each`
        reporter
        ${path.join(path.dirname(fileURLToPath(configURL)), 'missing-reporter.js')}
        ${new URL('missing-reporter.js', configURL).href}
    `('an absolute path or a URL is shown as written $reporter', async ({ reporter }) => {
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, { reporters: [reporter] });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(extractImportErrors(config)).toEqual([
            oc({ error: expectError(`Reporter "${reporter}", referenced by "${configName}": not found`) }),
        ]);
    });

    test('a reporter with an unset variable is left out', async () => {
        vi.stubEnv('CSPELL_TEST_DIR', undefined);
        const loader = createConfigLoader();
        const configFile = loader.createCSpellConfigFile(configURL, {
            reporters: ['default', '${env:CSPELL_TEST_DIR}/reporter.js'],
        });

        const config = await loader.mergeConfigFileWithImports(configFile);

        expect(config.reporters).toEqual(['default']);
    });

    /** A message line for a file that the config at `configURL` refers to. */
    function pathMessage(label: string, file: string, problem: string): string {
        return `${label} "${file}", referenced by "${configName}": ${problem}`;
    }
});

function u(url: string | URL, ref?: string | URL): URL {
    return new URL(url, ref);
}

function uh(url: string | URL, ref?: string | URL): string {
    return u(url, ref).href;
}

describe('Validate resolveGlobRoot', () => {
    test.each`
        globRoot                        | cfgUrl                                                                 | expected
        ${undefined}                    | ${import.meta.url}                                                     | ${rp(fileURLToPath(u('.', import.meta.url)))}
        ${undefined}                    | ${uh('../not/found/cfg.json', import.meta.url)}                        | ${fileURLToPath(u('../not/found', import.meta.url))}
        ${undefined}                    | ${uh('./.vscode/cspell.json', import.meta.url)}                        | ${'${cwd}'}
        ${undefined}                    | ${uh('./.config/.cspell.json', import.meta.url)}                       | ${rp(fileURLToPath(u('.', import.meta.url)))}
        ${undefined}                    | ${cUrl(import.meta.url, { scheme: 'vscode-vfs' }).href}                | ${uh('.', cUrl(import.meta.url, { scheme: 'vscode-vfs' }))}
        ${undefined}                    | ${uh('vscode-vfs://github/streetsidesoftware/cspell-dicts/README.md')} | ${'vscode-vfs://github/streetsidesoftware/cspell-dicts/'}
        ${'..'}                         | ${uh('vscode-vfs://github/streetsidesoftware/cspell-dicts/README.md')} | ${'vscode-vfs://github/streetsidesoftware/'}
        ${'..' + path.sep + 'frontend'} | ${uh('vscode-vfs://github/streetsidesoftware/cspell-dicts/README.md')} | ${'vscode-vfs://github/streetsidesoftware/frontend/'}
        ${'${root}'}                    | ${import.meta.url}                                                     | ${'${root}'}
        ${'${root}/docs'}               | ${import.meta.url}                                                     | ${'${root}/docs'}
        ${'${cwd}/docs'}                | ${import.meta.url}                                                     | ${'${cwd}/docs'}
    `('resolveGlobRoot $globRoot, $cfgUrl', ({ globRoot, cfgUrl, expected }) => {
        const url = toFileUrl(cfgUrl);
        const r = resolveGlobRoot({ globRoot }, url);
        expect(r).toEqual(expected);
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
        const pCfg = loader.readSettingsAsync(file, relativeTo);
        await expect(pCfg).rejects.toThrow(
            'Warning: cspell is running in a PnP environment but the configuration file is not trusted. PnP support should be disabled.',
        );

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

// cspell:ignore unstub
