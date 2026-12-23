import type { CSpellSettingsWithSourceTrace, CSpellUserSettings, IConfigLoader, StopAtLocation } from 'cspell-lib';
import { createConfigLoader, extractImportErrors, mergeSettings } from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import { filenameToUrl } from '../files/index.js';
import type { BaseOptions, CSpellConfigFile } from '../options.js';
import { ConfigReadError, toError } from '../util/errors.js';
import { calcFileConfigSearchStops } from './configSearchStops.js';
import type { RequestContext } from './RequestContext.js';

export interface ConfigInfo {
    config: CSpellUserSettings;
    /**
     * The config files that were loaded, in merge order. Empty when there are none.
     */
    urls: URL[];
    /**
     * Where the search for each file's config stops.
     */
    stopConfigSearchAt?: (URL | StopAtLocation)[] | undefined;
}

/**
 * The options for loading a config with an existing config loader.
 */
export interface ConfigLoadingOptions {
    readonly configLoader: IConfigLoader;
    readonly root: URL;
    readonly stopConfigSearchAt: readonly (URL | StopAtLocation)[] | undefined;
}

/**
 * Loads the configs of one request.
 */
export class RequestConfigLoader implements Disposable {
    readonly #loader: IConfigLoader;
    readonly #rootUrl: URL;

    constructor(loader: IConfigLoader, rootUrl: URL) {
        this.#loader = loader;
        this.#rootUrl = rootUrl;
    }

    /**
     * Load the request's config, and work out where the search for each file's config stops.
     *
     * - The config files named by `configFile` are used or, without one, the file named by `CSPELL_CONFIG_PATH`. The
     *   error of a file that can't be read is in the config.
     * - When no config file is named, search from the root.
     * - When the search finds nothing, use the file named by `CSPELL_DEFAULT_CONFIG_PATH`. It's ignored when it can't be
     *   read.
     *
     * @param givenStops - the resolved `--stop-config-search-at` folders.
     */
    async loadConfig(configFile: BaseOptions['config'], givenStops?: URL[] | undefined): Promise<ConfigInfo> {
        const named = namedConfigs(configFile);
        if (named.length) {
            const cfgFiles = await Promise.all(
                named.map((cfg) => (typeof cfg === 'string' ? this.#readConfigHandleError(cfg) : cfg)),
            );
            return this.#mergeConfigFiles(cfgFiles, givenStops);
        }
        const config = await this.#loader.searchForConfig(this.#rootUrl, { stopSearchAt: givenStops });

        const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
        if (!config && defaultConfigFile) {
            const cfgFile = await this.#readConfigFile(defaultConfigFile);
            if (!(cfgFile instanceof Error)) {
                return this.#mergeConfigFiles([cfgFile], givenStops);
            }
        }

        const filename = config?.__importRef?.filename;
        return {
            config: config || {},
            urls: filename ? [filenameToUrl(filename)] : [],
            stopConfigSearchAt: calcFileConfigSearchStops(givenStops, this.#rootUrl, !!config),
        };
    }

    /**
     * Load the request's config, for a request that has no reporter to report config errors.
     */
    async loadConfigOrThrow(configFile: BaseOptions['config']): Promise<ConfigInfo> {
        const configInfo = await this.loadConfig(configFile);
        const errors = extractImportErrors(configInfo.config);
        if (errors.length) throw new ConfigReadError(errors.map((ref) => ref.error));
        return configInfo;
    }

    /**
     * Get the options for loading more configs in the request with this loader.
     *
     * @param configInfo - the request's config, from `loadConfig`.
     */
    getConfigLoadingOptions(configInfo: ConfigInfo): ConfigLoadingOptions {
        return {
            configLoader: this.#loader,
            root: this.#rootUrl,
            stopConfigSearchAt: configInfo.stopConfigSearchAt,
        };
    }

    /**
     * Merge the default settings, the global settings, and `config`, in that order.
     *
     * @param defaultConfiguration - the `--default-configuration` option. It overrides `loadDefaultConfiguration` in
     *   `config`.
     */
    async mergeWithBaseSettings(
        config: CSpellUserSettings,
        defaultConfiguration: boolean | undefined,
    ): Promise<CSpellSettingsWithSourceTrace> {
        const loadDefault = defaultConfiguration ?? config.loadDefaultConfiguration ?? true;
        return mergeSettings(
            await this.#loader.getDefaultSettings(loadDefault),
            await this.#loader.getGlobalSettingsAsync(),
            config,
        );
    }

    getStats(): ReturnType<IConfigLoader['getStats']> {
        return this.#loader.getStats();
    }

    dispose(): void {
        this.#loader.dispose();
    }

    [Symbol.dispose](): void {
        this.dispose();
    }

    async #mergeConfigFiles(cfgFiles: CSpellConfigFile[], givenStops: URL[] | undefined): Promise<ConfigInfo> {
        const config = await this.#loader.mergeConfigFilesWithImports(cfgFiles);
        return {
            config,
            urls: cfgFiles.map((cfgFile) => cfgFile.url),
            stopConfigSearchAt: calcFileConfigSearchStops(givenStops, this.#rootUrl, false),
        };
    }

    async #readConfigHandleError(filename: string): Promise<CSpellConfigFile> {
        const result = await this.#readConfigFile(filename);
        if (!(result instanceof Error)) return result;
        const settings: CSpellSettingsWithSourceTrace = { __importRef: { filename, error: result } };
        return { url: filenameToUrl(filename), settings };
    }

    async #readConfigFile(filename: string): Promise<CSpellConfigFile | Error> {
        // The loader returns most errors, but throws for a malformed URL.
        return this.#loader.readConfigFile(filename).catch(toError);
    }
}

/**
 * Create the config loader for a request.
 *
 * It shares no config files or global settings with other requests. The default settings are shared by all loaders.
 */
export function createRequestConfigLoader(context: RequestContext): RequestConfigLoader {
    const rootUrl = new URL(context.rootHref);
    const loader = createConfigLoader(undefined, {
        root: context.isRootSpecified ? rootUrl : undefined,
        legacyGlobBehavior: context.legacyGlobBehavior,
        envSubstitution: context.envSubstitution,
    });
    // The new loader has nothing to clear. This makes it import JavaScript configs under a new URL. Without that, Node.js
    // returns the module it loaded for an earlier request, even when the file has changed.
    loader.clearCachedSettingsFiles();
    return new RequestConfigLoader(loader, rootUrl);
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

function toConfigList(configFile: BaseOptions['config']): (string | CSpellConfigFile)[] {
    if (configFile === undefined) return [];
    return Array.isArray(configFile) ? configFile : [configFile];
}
