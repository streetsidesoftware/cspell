import { toFileDirURL } from '@cspell/url';
import type { CSpellUserSettings, StopAtLocation } from 'cspell-lib';
import * as cspell from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { BaseOptions, CSpellConfigFile } from '../options.js';
import { calcFileConfigSearchStops } from './configSearchStops.js';
import { filenameToUrl } from './fileHelper.js';

export interface ConfigInfo {
    config: CSpellUserSettings;
    /**
     * The config files that were loaded, in merge order. Empty when there are none.
     */
    urls: URL[];
    /**
     * The config file was found by searching, rather than given or taken from `CSPELL_DEFAULT_CONFIG_PATH`.
     */
    foundBySearch: boolean;
}

export interface FileConfigInfo {
    configInfo: ConfigInfo;
    filename: string;
    text: string;
    languageIds: string[];
}

export interface RunConfig {
    configInfo: ConfigInfo;
    /**
     * Where the search for each file's config stops.
     */
    stopConfigSearchAt: (URL | StopAtLocation)[] | undefined;
}

/**
 * Read the config for a run from `root`, and work out where the search for each file's config stops.
 *
 * @param givenStops - the resolved `--stop-config-search-at` folders.
 */
export async function readRunConfig(
    configFile: BaseOptions['config'],
    root: string,
    givenStops: URL[] | undefined,
): Promise<RunConfig> {
    const configInfo = await readConfig(configFile, root, givenStops);
    const stopConfigSearchAt = calcFileConfigSearchStops(givenStops, toFileDirURL(root), configInfo.foundBySearch);
    return { configInfo, stopConfigSearchAt };
}

export async function readConfig(
    configFile: BaseOptions['config'],
    root: string | undefined,
    stopConfigSearchAt?: URL[] | undefined,
): Promise<ConfigInfo> {
    const envConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_CONFIG_PATH);
    const given = toConfigList(configFile);
    // An empty environment variable counts as unset.
    const named = given.length ? given : envConfigFile ? [envConfigFile] : [];

    if (named.length) {
        const cfgFiles = await Promise.all(
            named.map((cfg) => (typeof cfg === 'string' ? readConfigHandleError(cfg) : cfg)),
        );
        return configFilesToConfigInfo(cfgFiles);
    }
    const config = await cspell.searchForConfig(root, { stopSearchAt: stopConfigSearchAt });

    const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
    if (!config && defaultConfigFile) {
        const cfgFile = await readConfigFile(defaultConfigFile).catch(() => undefined);
        if (cfgFile) {
            return configFilesToConfigInfo([cfgFile]);
        }
    }

    const filename = config?.__importRef?.filename;
    return {
        config: config || {},
        urls: filename ? [filenameToUrl(filename)] : [],
        foundBySearch: !!config,
    };
}

async function configFilesToConfigInfo(cfgFiles: CSpellConfigFile[]): Promise<ConfigInfo> {
    const config = await cspell.resolveConfigFiles(cfgFiles);
    return { config, urls: cfgFiles.map((cfgFile) => cfgFile.url), foundBySearch: false };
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
