import { toFileDirURL, toFileURL } from '@cspell/url';
import { CSpellConfigFileInMemory } from 'cspell-config-lib';
import type { CSpellUserSettings } from 'cspell-lib';
import * as cspell from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { CSpellConfigFile } from '../options.js';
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

export async function readConfig(
    configFile: string | CSpellConfigFile | undefined,
    root: string | undefined,
    stopConfigSearchAt?: URL[] | undefined,
): Promise<ConfigInfo> {
    configFile ??= getEnvironmentVariable(environmentKeys.CSPELL_CONFIG_PATH);

    if (configFile) {
        const cfgFile = typeof configFile === 'string' ? await readConfigHandleError(configFile) : configFile;
        return configFileToConfigInfo(cfgFile);
    }
    const config = await cspell.searchForConfig(root, { stopSearchAt: stopConfigSearchAt });

    const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
    if (!config && defaultConfigFile) {
        const cfgFile = await readConfigFile(defaultConfigFile).catch(() => undefined);
        if (cfgFile) {
            return configFileToConfigInfo(cfgFile);
        }
    }

    const filename = config?.__importRef?.filename;
    return {
        config: config || {},
        urls: filename ? [filenameToUrl(filename)] : [],
        foundBySearch: !!config,
    };
}

/**
 * The config for the `--config` files.
 * Several files become an in-memory config that imports them in the order given.
 * Each file is read as a single `--config` is, and imported by its URL.
 */
export async function configForNamedFiles(files: string[] | undefined): Promise<string | CSpellConfigFile | undefined> {
    if (!files?.length) return undefined;
    if (files.length === 1) return files[0];
    const configFiles = await Promise.all(files.map((file) => readConfigHandleError(file)));
    const url = toFileURL('cspell-command-line.json', toFileDirURL(process.cwd()));
    return new CSpellConfigFileInMemory(url, { import: configFiles.map((cfgFile) => cfgFile.url.href) });
}

async function configFileToConfigInfo(cfgFile: CSpellConfigFile): Promise<ConfigInfo> {
    const config = await cspell.resolveConfigFileImports(cfgFile);
    // An in-memory config has no file of its own: the files it imports are the ones loaded.
    const urls = cfgFile instanceof CSpellConfigFileInMemory ? importUrls(cfgFile) : [cfgFile.url];
    return { config, urls, foundBySearch: false };
}

function importUrls(cfgFile: CSpellConfigFile): URL[] {
    const imports = cfgFile.settings.import;
    const names = typeof imports === 'string' ? [imports] : imports || [];
    return names.map((name) => toFileURL(name, cfgFile.url));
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
