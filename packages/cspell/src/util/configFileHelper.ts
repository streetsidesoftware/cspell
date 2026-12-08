import { toFileDirURL } from '@cspell/url';
import type { CSpellUserSettings, StopAtLocation } from 'cspell-lib';
import * as cspell from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { BaseOptions, CSpellConfigFile } from '../options.js';
import { calcFileConfigSearchStops } from './configSearchStops.js';
import { ConfigReadError } from './errors.js';
import { filenameToUrl } from './fileHelper.js';

export interface ConfigInfo {
    config: CSpellUserSettings;
    /**
     * The config files that were loaded, in merge order. Empty when there are none.
     */
    urls: URL[];
    /**
     * Where the search for each file's config stops, when the config is read from a root.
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
 * Read the config for a command. With a root, also work out where the search for each file's config stops.
 *
 * @param givenStops - the resolved `--stop-config-search-at` folders.
 */
export async function readConfig(
    configFile: BaseOptions['config'],
    root: string | undefined,
    givenStops?: URL[] | undefined,
): Promise<ConfigInfo> {
    const named = namedConfigs(configFile);
    const rootUrl = root === undefined ? undefined : toFileDirURL(root);

    if (named.length) {
        const cfgFiles = await Promise.all(
            named.map((cfg) => (typeof cfg === 'string' ? readConfigHandleError(cfg) : cfg)),
        );
        return configFilesToConfigInfo(cfgFiles, rootUrl, givenStops);
    }
    const config = await cspell.searchForConfig(root, { stopSearchAt: givenStops });

    const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
    if (!config && defaultConfigFile) {
        const cfgFile = await readConfigFile(defaultConfigFile).catch(() => undefined);
        if (cfgFile) {
            return configFilesToConfigInfo([cfgFile], rootUrl, givenStops);
        }
    }

    const filename = config?.__importRef?.filename;
    return {
        config: config || {},
        urls: filename ? [filenameToUrl(filename)] : [],
        stopConfigSearchAt: rootUrl && calcFileConfigSearchStops(givenStops, rootUrl, !!config),
    };
}

/**
 * Read the config for a command that has no reporter to report config errors.
 * Without a named config, search from the current folder, as `lint` does when no root is given.
 *
 * @throws ConfigReadError if the config file, or a file it imports, cannot be read.
 */
export async function readConfigOrThrow(configFile: BaseOptions['config']): Promise<ConfigInfo> {
    const configInfo = await readConfig(configFile, process.cwd());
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
    cfgFiles: CSpellConfigFile[],
    rootUrl: URL | undefined,
    givenStops: URL[] | undefined,
): Promise<ConfigInfo> {
    const config = await cspell.resolveConfigFiles(cfgFiles);
    return {
        config,
        urls: cfgFiles.map((cfgFile) => cfgFile.url),
        stopConfigSearchAt: rootUrl && calcFileConfigSearchStops(givenStops, rootUrl, false),
    };
}

function toConfigList(configFile: BaseOptions['config']): (string | CSpellConfigFile)[] {
    if (configFile === undefined) return [];
    return Array.isArray(configFile) ? configFile : [configFile];
}

export function readConfigFile(filename: string | URL): Promise<CSpellConfigFile> {
    return cspell.readConfigFile(filename);
}

async function readConfigHandleError(filename: string | URL): Promise<CSpellConfigFile> {
    try {
        return await readConfigFile(filename);
    } catch (e) {
        const settings: cspell.CSpellSettingsWithSourceTrace = {
            __importRef: {
                filename: filename.toString(),
                error: e as Error,
            },
        };
        return { url: filenameToUrl(filename), settings };
    }
}
