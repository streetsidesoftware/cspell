import { toFileDirURL } from '@cspell/url';
import type { CSpellUserSettings, StopAtLocation } from 'cspell-lib';
import * as cspell from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { BaseOptions, ConfigTrustLevel, CSpellConfigFile } from '../options.js';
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
     * The config files were named, not found by searching.
     */
    named: boolean;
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
 *
 * Below `full` trust, the default loader is left untrusted, for the config files found later.
 */
export async function readConfig(
    configFile: BaseOptions['config'],
    root: string,
    givenStops?: URL[] | undefined,
    trustLevel: ConfigTrustLevel = 'full',
): Promise<ConfigInfo> {
    const named = namedConfigs(configFile);
    const rootUrl = toFileDirURL(root);

    if (named.length) {
        return loadNamedConfigs(trustLevel, async () => {
            const cfgFiles = await Promise.all(
                named.map((cfg) => (typeof cfg === 'string' ? readConfigHandleError(cfg) : cfg)),
            );
            return configFilesToConfigInfo(cfgFiles, rootUrl, givenStops);
        });
    }

    if (trustLevel !== 'full') {
        cspell.getDefaultConfigLoader().setIsTrusted(false);
    }
    const config = await cspell.searchForConfig(root, { stopSearchAt: givenStops });

    const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
    if (!config && defaultConfigFile) {
        const configInfo = await loadNamedConfigs(trustLevel, async () => {
            const cfgFile = await readConfigFile(defaultConfigFile).catch(() => undefined);
            return cfgFile && configFilesToConfigInfo([cfgFile], rootUrl, givenStops);
        });
        if (configInfo) return configInfo;
    }

    const filename = config?.__importRef?.filename;
    return {
        config: config || {},
        urls: filename ? [filenameToUrl(filename)] : [],
        named: false,
        stopConfigSearchAt: calcFileConfigSearchStops(givenStops, rootUrl, !!config),
    };
}

/**
 * Read the config for a command that has no reporter to report config errors.
 *
 * Without a named config, search from the current folder, as `lint` does when no root is given.
 */
export async function readConfigOrThrow(
    configFile: BaseOptions['config'],
    trustLevel: ConfigTrustLevel = 'full',
): Promise<ConfigInfo> {
    if (trustLevel !== 'full') {
        cspell.getDefaultConfigLoader().setContext({ envSubstitution: false });
    }
    const configInfo = await readConfig(configFile, process.cwd(), undefined, trustLevel);
    const errors = cspell.extractImportErrors(configInfo.config);
    if (errors.length) throw new ConfigReadError(errors.map((ref) => ref.error));
    return configInfo;
}

/**
 * Call `load` with the trust that named config files have. At `low`, that is more than files found later have.
 *
 * Below `full`, the default loader is untrusted afterward.
 */
async function loadNamedConfigs<T>(trustLevel: ConfigTrustLevel, load: () => Promise<T>): Promise<T> {
    if (trustLevel === 'full') return load();
    const loader = cspell.getDefaultConfigLoader();
    loader.setIsTrusted(trustLevel === 'low');
    try {
        return await load();
    } finally {
        loader.setIsTrusted(false);
    }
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
    rootUrl: URL,
    givenStops: URL[] | undefined,
): Promise<ConfigInfo> {
    const config = await cspell.resolveConfigFiles(cfgFiles);
    return {
        config,
        urls: cfgFiles.map((cfgFile) => cfgFile.url),
        named: true,
        stopConfigSearchAt: calcFileConfigSearchStops(givenStops, rootUrl, false),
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
