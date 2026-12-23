import type { CSpellSettings } from '@cspell/cspell-types';
import type { CSpellConfigFile, ICSpellConfigFile } from 'cspell-config-lib';

import { toError } from '../../../util/errors.js';
import { toFileUrl } from '../../../util/url.js';
import type { IConfigLoader, SearchForConfigOptions } from './configLoader.js';
import { getDefaultConfigLoaderInternal } from './configLoader.js';
import { configErrorToRawSettings, configToRawSettings } from './configToRawSettings.js';
import type { PnPSettingsOptional } from './PnPSettings.js';
import type { CSpellSettingsI, CSpellSettingsWST } from './types.js';

export type { CSpellConfigFile, ICSpellConfigFile } from 'cspell-config-lib';

const gcl = getDefaultConfigLoaderInternal;

/** Kept for the whole process. Clearing the default loader's cache doesn't reload them. */
let defaultSettings: Promise<CSpellSettingsI> | undefined = undefined;

/**
 *
 * @param searchFrom the directory / file to start searching from.
 * @param options - Optional settings including stop location and Yarn PnP configuration.
 * @returns the resulting settings
 */

export function searchForConfig(
    searchFrom: URL | string | undefined,
    options?: SearchForConfigOptions,
): Promise<CSpellSettingsI | undefined> {
    return gcl().searchForConfig(searchFrom, options);
}

/**
 * Load a CSpell configuration files.
 * @param file - path or package reference to load.
 * @param pnpSettings - PnP settings
 * @returns normalized CSpellSettings
 */

export async function loadConfig(file: string, pnpSettings?: PnPSettingsOptional): Promise<CSpellSettingsI> {
    return gcl().readSettingsAsync(file, undefined, pnpSettings);
}

/**
 * Resolve the imports in the settings file.
 * @param settings - settings to resolve imports for
 * @param filename - the filename of the settings file, use cwd if not available.
 * @returns
 */
export async function resolveSettingsImports(
    settings: CSpellSettings,
    filename: string | URL,
): Promise<CSpellSettingsI> {
    return gcl().resolveSettingsImports(settings, filename);
}

export async function readConfigFile(filename: string | URL, relativeTo?: string | URL): Promise<CSpellConfigFile> {
    const result = await gcl().readConfigFile(filename, relativeTo);
    if (result instanceof Error) {
        throw result;
    }
    return result;
}

export async function resolveConfigFileImports(configFile: ICSpellConfigFile): Promise<CSpellSettingsI> {
    return gcl().mergeConfigFileWithImports(configFile, configFile.settings);
}

/**
 * Resolve the imports of each configuration file and merge the results in the order given.
 * Later files override earlier ones.
 * @param configFiles - configuration files to merge.
 * @returns the merged settings.
 */
export async function resolveConfigFiles(configFiles: readonly ICSpellConfigFile[]): Promise<CSpellSettingsI> {
    return gcl().mergeConfigFilesWithImports(configFiles);
}

/**
 * Loads and caches the global settings.
 * @returns - global settings
 */
export function getGlobalSettingsAsync(): Promise<CSpellSettingsI> {
    return gcl().getGlobalSettingsAsync();
}

/**
 * Get the default settings that come with cspell.
 *
 * @param useDefaultDictionaries - `false` leaves out the bundled dictionaries, the settings for each language and
 *   file type, and the default ignore patterns, such as those for URLs and email addresses. Default: `true`.
 */
export function getDefaultSettings(useDefaultDictionaries = true): Promise<CSpellSettingsI> {
    if (!useDefaultDictionaries) return gcl().getDefaultSettings(false);
    defaultSettings ??= gcl().getDefaultSettings();
    return defaultSettings;
}

/**
 * Get the default settings that come with cspell, with the bundled dictionaries.
 */
export function getDefaultBundledSettingsAsync(): Promise<CSpellSettingsI> {
    return getDefaultSettings();
}

export function getCachedFileSize(): number {
    return cachedFiles().size;
}

export function clearCachedSettingsFiles(): void {
    return gcl().clearCachedSettingsFiles();
}

export function getDefaultConfigLoader(): IConfigLoader {
    return getDefaultConfigLoaderInternal();
}

export function configLoaderOrDefault(configLoader: IConfigLoader | undefined): IConfigLoader {
    return configLoader ?? getDefaultConfigLoader();
}

function cachedFiles() {
    return gcl()._cachedFiles;
}

export async function readRawSettings(filename: string | URL, relativeTo?: string | URL): Promise<CSpellSettingsWST> {
    try {
        const cfg = await readConfigFile(filename, relativeTo);
        return configToRawSettings(cfg);
    } catch (e) {
        return configErrorToRawSettings(toError(e), toFileUrl(filename));
    }
}
