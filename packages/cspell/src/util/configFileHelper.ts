import { toFileDirURL } from '@cspell/url';
import type { CSpellUserSettings, IConfigLoader, StopAtLocation } from 'cspell-lib';
import * as cspell from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { BaseOptions, CSpellConfigFile } from '../options.js';
import { calcFileConfigSearchStops } from './configSearchStops.js';
import { ConfigReadError } from './errors.js';
import { filenameToUrl } from './fileHelper.js';

export interface ConfigInfo {
    config: CSpellUserSettings;
    /**
     * The loader that read the config. It also loads each file's config.
     */
    configLoader: IConfigLoader;
    /**
     * The config files that were loaded, in merge order. Empty when there are none.
     */
    urls: URL[];
    /**
     * Where the search for each file's config stops.
     */
    stopConfigSearchAt?: (URL | StopAtLocation)[] | undefined;
}

export interface FileConfigInfo {
    configInfo: ConfigInfo;
    filename: string;
    text: string;
    languageIds: string[];
}

/**
 * Read the config for a command.
 *
 * Also work out where the search for each file's config stops. The given stops are the resolved
 * `--stop-config-search-at` folders.
 */
export async function readConfig(
    configLoader: IConfigLoader,
    configFile: BaseOptions['config'],
    root: string,
    givenStops?: URL[] | undefined,
): Promise<ConfigInfo> {
    const named = namedConfigs(configFile);
    const rootUrl = toFileDirURL(root);

    if (named.length) {
        const cfgFiles = await Promise.all(
            named.map((cfg) => (typeof cfg === 'string' ? readConfigHandleError(configLoader, cfg) : cfg)),
        );
        return configFilesToConfigInfo(configLoader, cfgFiles, rootUrl, givenStops);
    }
    const config = await configLoader.searchForConfig(root, { stopSearchAt: givenStops });

    const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
    if (!config && defaultConfigFile) {
        const cfgFile = await readConfigFile(configLoader, defaultConfigFile).catch(() => undefined);
        if (cfgFile) {
            return configFilesToConfigInfo(configLoader, [cfgFile], rootUrl, givenStops);
        }
    }

    const filename = config?.__importRef?.filename;
    return {
        config: config || {},
        configLoader,
        urls: filename ? [filenameToUrl(filename)] : [],
        stopConfigSearchAt: calcFileConfigSearchStops(givenStops, rootUrl, !!config),
    };
}

/**
 * Read the config for a command that has no reporter to report config errors.
 *
 * Without a named config, search from the current folder, as `lint` does when no root is given.
 */
export async function readConfigOrThrow(
    configLoader: IConfigLoader,
    configFile: BaseOptions['config'],
): Promise<ConfigInfo> {
    const configInfo = await readConfig(configLoader, configFile, process.cwd());
    const errors = cspell.extractImportErrors(configInfo.config);
    if (errors.length) throw new ConfigReadError(errors.map((ref) => ref.error));
    return configInfo;
}

/**
 * The config files named by `--config` or, without one, by `CSPELL_CONFIG_PATH`.
 */
function namedConfigs(configFile: BaseOptions['config']): (string | CSpellConfigFile)[] {
    const given = toConfigList(configFile);
    if (given.length) return given;
    const envConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_CONFIG_PATH);
    // An empty environment variable counts as unset.
    return envConfigFile ? [envConfigFile] : [];
}

async function configFilesToConfigInfo(
    configLoader: IConfigLoader,
    cfgFiles: CSpellConfigFile[],
    rootUrl: URL,
    givenStops: URL[] | undefined,
): Promise<ConfigInfo> {
    const config = await configLoader.mergeConfigFilesWithImports(cfgFiles);
    return {
        config,
        configLoader,
        urls: cfgFiles.map((cfgFile) => cfgFile.url),
        stopConfigSearchAt: calcFileConfigSearchStops(givenStops, rootUrl, false),
    };
}

function toConfigList(configFile: BaseOptions['config']): (string | CSpellConfigFile)[] {
    if (configFile === undefined) return [];
    return Array.isArray(configFile) ? configFile : [configFile];
}

async function readConfigFile(configLoader: IConfigLoader, filename: string): Promise<CSpellConfigFile> {
    const result = await configLoader.readConfigFile(filename);
    if (result instanceof Error) throw result;
    return result;
}

async function readConfigHandleError(configLoader: IConfigLoader, filename: string): Promise<CSpellConfigFile> {
    try {
        return await readConfigFile(configLoader, filename);
    } catch (e) {
        const settings: cspell.CSpellSettingsWithSourceTrace = {
            __importRef: {
                filename,
                error: e as Error,
            },
        };
        return { url: filenameToUrl(filename), settings };
    }
}
