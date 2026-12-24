import type { CSpellSettingsWithSourceTrace, CSpellUserSettings, IConfigLoader, StopAtLocation } from 'cspell-lib';
import { createConfigLoader, extractImportErrors, mergeSettings } from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import { filenameToUrl } from '../files/index.js';
import type { BaseOptions, ConfigTrustLevel, CSpellConfigFile } from '../options.js';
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
     * The config files were named, not found by searching.
     */
    isNamed: boolean;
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
    readonly #trustLevel: ConfigTrustLevel;

    /**
     * @param loader - below `full`, it must be untrusted.
     */
    constructor(loader: IConfigLoader, rootUrl: URL, trustLevel: ConfigTrustLevel) {
        this.#loader = loader;
        this.#rootUrl = rootUrl;
        this.#trustLevel = trustLevel;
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
            return this.#loadNamed(async () => {
                const cfgFiles = await Promise.all(
                    named.map((cfg) => (typeof cfg === 'string' ? this.#readConfigHandleError(cfg) : cfg)),
                );
                return this.#mergeConfigFiles(cfgFiles, givenStops);
            });
        }
        const config = await this.#loader.searchForConfig(this.#rootUrl, { stopSearchAt: givenStops });

        const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
        if (!config && defaultConfigFile) {
            const configInfo = await this.#loadNamed(async () => {
                const cfgFile = await this.#readConfigFile(defaultConfigFile);
                return cfgFile instanceof Error ? undefined : this.#mergeConfigFiles([cfgFile], givenStops);
            });
            if (configInfo) return configInfo;
        }

        const filename = config?.__importRef?.filename;
        return {
            config: config || {},
            urls: filename ? [filenameToUrl(filename)] : [],
            isNamed: false,
            stopConfigSearchAt: calcFileConfigSearchStops(givenStops, this.#rootUrl, !!config),
        };
    }

    /**
     * Load the request's config, for a request that has no reporter to report config errors.
     *
     * @param givenStops - the resolved `--stop-config-search-at` folders.
     */
    async loadConfigOrThrow(configFile: BaseOptions['config'], givenStops?: URL[] | undefined): Promise<ConfigInfo> {
        const configInfo = await this.loadConfig(configFile, givenStops);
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
     */
    async mergeWithBaseSettings(config: CSpellUserSettings): Promise<CSpellSettingsWithSourceTrace> {
        return mergeSettings(
            await this.#loader.getDefaultSettings(config.loadDefaultConfiguration ?? true),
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

    /**
     * Call `load` to read and merge named config files. At `low`, the loader is trusted until they are loaded.
     */
    async #loadNamed<T>(load: () => Promise<T>): Promise<T> {
        if (this.#trustLevel !== 'low') return load();
        this.#loader.setIsTrusted(true);
        try {
            return await load();
        } finally {
            this.#loader.setIsTrusted(false);
        }
    }

    async #mergeConfigFiles(cfgFiles: CSpellConfigFile[], givenStops: URL[] | undefined): Promise<ConfigInfo> {
        const config = await this.#loader.mergeConfigFilesWithImports(cfgFiles);
        return {
            config,
            urls: cfgFiles.map((cfgFile) => cfgFile.url),
            isNamed: true,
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
    const isFullTrust = context.trustLevel === 'full';
    const loader = createConfigLoader(undefined, {
        root: context.isRootSpecified ? rootUrl : undefined,
        legacyGlobBehavior: context.legacyGlobBehavior,
        // Named configs are read by a trusted loader at `low`, so its trust doesn't disable this.
        envSubstitution: isFullTrust ? context.envSubstitution : false,
    });
    // The new loader has nothing to clear. This makes it import JavaScript configs under a new URL. Without that, Node.js
    // returns the module it loaded for an earlier request, even when the file has changed.
    loader.clearCachedSettingsFiles();
    if (!isFullTrust) loader.setIsTrusted(false);
    return new RequestConfigLoader(loader, rootUrl, context.trustLevel);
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
