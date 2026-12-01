import { toFileDirURL, toFileURL } from '@cspell/url';
import type { CSpellUserSettings } from 'cspell-lib';
import * as cspell from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { CSpellConfigFile } from '../options.js';
import { filenameToUrl, relativeToCwd } from './fileHelper.js';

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
 * The loaded config files for display, relative to `cwd`.
 */
export function formatConfigFiles(configInfo: ConfigInfo, separator: string, cwd?: string): string {
    return configInfo.urls.map((url) => relativeToCwd(url, cwd)).join(separator) || 'None found';
}

/**
 * The config for the `--config` files.
 * Several files become an in-memory config that imports them in the order given.
 * Its URL is the current folder, so each import resolves as a single `--config` does.
 */
export function configForNamedFiles(files: string[] | undefined): string | CSpellConfigFile | undefined {
    if (!files?.length) return undefined;
    if (files.length === 1) return files[0];
    return { url: toFileDirURL(process.cwd()), settings: { import: files } };
}

async function configFileToConfigInfo(cfgFile: CSpellConfigFile): Promise<ConfigInfo> {
    const config = await cspell.resolveConfigFileImports(cfgFile);
    const urls = isImportsOnly(cfgFile) ? await resolveImports(cfgFile) : [cfgFile.url];
    return { config, urls, foundBySearch: false };
}

/**
 * A config at a folder URL that imports files has no file of its own, such as the one built for several `--config`
 * files. A folder given as `--config` also has a folder URL, but no imports.
 */
function isImportsOnly(cfgFile: CSpellConfigFile): boolean {
    return cfgFile.url.pathname.endsWith('/') && !!cfgFile.settings.import;
}

async function resolveImports(cfgFile: CSpellConfigFile): Promise<URL[]> {
    const imports = cfgFile.settings.import;
    const names = typeof imports === 'string' ? [imports] : imports || [];
    const resolved = await Promise.all(names.map((name) => cspell.resolveFile(name, cfgFile.url)));
    return resolved.map((r) => toFileURL(r.filename));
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
