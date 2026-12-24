import { mergeSettings } from 'cspell-lib';

import { createFolderLookup } from '../files/index.js';
import type { BaseOptions } from '../options.js';
import * as util from '../util/util.js';
import { resolveStopFolders } from './configSearchStops.js';
import type { ConfigInfo, RequestConfigLoader } from './RequestConfigLoader.js';
import { createRequestConfigLoader } from './RequestConfigLoader.js';
import type { RequestContextOptions } from './RequestContext.js';
import { createRequestContext } from './RequestContext.js';

/**
 * The command-line options that determine the initial config.
 *
 * A command doesn't need to have all of them. The ones it has work the same as in every other command.
 */
export interface InitialConfigOptions extends RequestContextOptions {
    readonly config?: BaseOptions['config'];
    readonly configSearch?: boolean | undefined;
    readonly stopConfigSearchAt?: readonly string[] | undefined;
    readonly defaultConfiguration?: boolean | undefined;
    readonly locale?: string | undefined;
    readonly languageId?: string | undefined;
    readonly validateDirectives?: boolean | undefined;
}

/**
 * The config a command starts from, and the loader for the configs it loads later.
 *
 * Disposing it disposes the loader.
 */
export interface InitialConfig extends ConfigInfo, Disposable {
    readonly configLoader: RequestConfigLoader;
}

/**
 * Load the config files, and merge the settings from the command line into them.
 *
 * The default settings and the global settings are not included. To add them, use `mergeWithBaseSettings` of the loader.
 *
 * A config file that can't be read is an error.
 */
export async function determineInitialConfig(options: InitialConfigOptions): Promise<InitialConfig> {
    const lookup = createFolderLookup();
    const context = await createRequestContext(options, lookup);
    const stopFolders = await resolveStopFolders(options.stopConfigSearchAt, lookup);
    const configLoader = createRequestConfigLoader(context);
    try {
        const configInfo = await configLoader.loadConfigOrThrow(options.config, stopFolders);
        return {
            ...configInfo,
            config: mergeSettings(configInfo.config, settingsFromOptions(options)),
            configLoader,
            [Symbol.dispose]: () => configLoader.dispose(),
        };
    } catch (e) {
        configLoader.dispose();
        throw e;
    }
}

function settingsFromOptions(options: InitialConfigOptions) {
    return util.clean({
        noConfigSearch: options.configSearch === undefined ? undefined : !options.configSearch,
        loadDefaultConfiguration: options.defaultConfiguration,
        // An empty value counts as not set.
        language: options.locale || undefined,
        languageId: options.languageId || undefined,
        validateDirectives: options.validateDirectives,
    });
}
