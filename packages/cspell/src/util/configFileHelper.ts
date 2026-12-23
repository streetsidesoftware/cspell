import { toFileDirURL } from '@cspell/url';
import { extractImportErrors, getDefaultConfigLoader } from 'cspell-lib';

import type { BaseOptions } from '../options.js';
import { ConfigReadError } from './errors.js';
import type { ConfigInfo } from './RequestConfigLoader.js';
import { RequestConfigLoader } from './RequestConfigLoader.js';

/**
 * Read the config for a command, with the config loader that all commands except `lint` share.
 *
 * Also work out where the search for each file's config stops. The given stops are the resolved
 * `--stop-config-search-at` folders.
 */
export function readConfig(
    configFile: BaseOptions['config'],
    root: string,
    givenStops?: URL[] | undefined,
): Promise<ConfigInfo> {
    // Not disposed, because the loader is shared.
    const configLoader = new RequestConfigLoader(getDefaultConfigLoader(), toFileDirURL(root));
    return configLoader.loadConfig(configFile, givenStops);
}

/**
 * Read the config for a command that has no reporter to report config errors.
 *
 * Without a named config, search from the current folder, as `lint` does when no root is given.
 */
export async function readConfigOrThrow(configFile: BaseOptions['config']): Promise<ConfigInfo> {
    const configInfo = await readConfig(configFile, process.cwd());
    const errors = extractImportErrors(configInfo.config);
    if (errors.length) throw new ConfigReadError(errors.map((ref) => ref.error));
    return configInfo;
}
