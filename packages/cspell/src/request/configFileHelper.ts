import { toFileDirURL } from '@cspell/url';
import { extractImportErrors, getDefaultConfigLoader } from 'cspell-lib';

import type { BaseOptions } from '../options.js';
import { ConfigReadError } from '../util/errors.js';
import type { ConfigInfo } from './RequestConfigLoader.js';
import { RequestConfigLoader } from './RequestConfigLoader.js';

/**
 * Read the config for a command, with the shared config loader.
 *
 * Also work out where the search for each file's config stops. The given stops are the resolved
 * `--stop-config-search-at` folders.
 */
export function readConfig(
    configFile: BaseOptions['config'],
    root: string,
    givenStops?: URL[] | undefined,
): Promise<ConfigInfo> {
    const configLoader = new RequestConfigLoader(getDefaultConfigLoader(), toFileDirURL(root));
    return configLoader.loadConfig(configFile, givenStops);
}

/**
 * Load the config of a request that has no reporter to report config errors.
 */
export async function loadConfigOrThrow(
    configLoader: RequestConfigLoader,
    configFile: BaseOptions['config'],
): Promise<ConfigInfo> {
    const configInfo = await configLoader.loadConfig(configFile);
    assertConfigWasRead(configInfo);
    return configInfo;
}

/**
 * Read the config for a command that has no reporter to report config errors, with the shared config loader.
 *
 * Without a named config, search from the current folder, as `lint` does when no root is given.
 */
export async function readConfigOrThrow(configFile: BaseOptions['config']): Promise<ConfigInfo> {
    const configInfo = await readConfig(configFile, process.cwd());
    assertConfigWasRead(configInfo);
    return configInfo;
}

function assertConfigWasRead(configInfo: ConfigInfo): void {
    const errors = extractImportErrors(configInfo.config);
    if (errors.length) throw new ConfigReadError(errors.map((ref) => ref.error));
}
