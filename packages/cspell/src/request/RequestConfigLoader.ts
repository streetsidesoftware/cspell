import type { CSpellSettingsWithSourceTrace, CSpellUserSettings, IConfigLoader, StopAtLocation } from 'cspell-lib';
import { createConfigLoader, extractImportErrors, ImportError, mergeSettings } from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import { filenameToUrl } from '../files/index.js';
import type { BaseOptions, ConfigTrustLevel, CSpellConfigFile } from '../options.js';
import { ConfigReadError } from '../util/errors.js';
import { calcFileConfigSearchStops } from './configSearchStops.js';
import type { RequestContext } from './RequestContext.js';
import { assertPnPIsAllowed } from './trustLevel.js';

export interface ConfigInfo {
    config: CSpellUserSettings;
    /**
     * The config files that were loaded, in merge order. Empty when there are none.
     */
    urls: URL[];
    /**
     * The config files were specified, not found by searching.
     */
    isSpecified: boolean;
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

    constructor(loader: IConfigLoader, rootUrl: URL, trustLevel: ConfigTrustLevel) {
        this.#loader = loader;
        this.#rootUrl = rootUrl;
        this.#trustLevel = trustLevel;
        if (trustLevel !== 'full') loader.setIsTrusted(false);
    }

    /**
     * Load the request's config, and work out where the search for each file's config stops.
     *
     * - The config files specified by `configFile` are used or, without one, the file specified by
     *   `CSPELL_CONFIG_PATH`. The error of a file that can't be read is in the config.
     * - When no config file is specified, search from the root.
     * - When the search finds nothing, use the file specified by `CSPELL_DEFAULT_CONFIG_PATH`. It's ignored when it
     *   can't be read.
     *
     * Below `full`, it's an error when Yarn Plug'n'Play is active before or after the config is loaded.
     *
     * @param stopFolders - the resolved `--stop-config-search-at` folders.
     */
    async loadConfig(configFile: BaseOptions['config'], stopFolders?: URL[] | undefined): Promise<ConfigInfo> {
        assertPnPIsAllowed(this.#trustLevel);
        const configInfo = await this.#loadConfig(configFile, stopFolders);
        // A JavaScript config can activate Plug'n'Play.
        assertPnPIsAllowed(this.#trustLevel);
        return configInfo;
    }

    async #loadConfig(configFile: BaseOptions['config'], stopFolders: URL[] | undefined): Promise<ConfigInfo> {
        const specifiedConfigs = determineSpecifiedConfigs(configFile);
        if (specifiedConfigs.length) {
            return this.#loadSpecified(async () => {
                const cfgFiles = await Promise.all(
                    specifiedConfigs.map((cfg) => (typeof cfg === 'string' ? this.#readConfigHandleError(cfg) : cfg)),
                );
                return this.#mergeConfigFiles(cfgFiles, stopFolders);
            });
        }
        const config = await this.#loader.searchForConfig(this.#rootUrl, { stopSearchAt: stopFolders });

        const defaultConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_DEFAULT_CONFIG_PATH);
        if (!config && defaultConfigFile) {
            const configInfo = await this.#loadSpecified(async () => {
                const cfgFile = await this.#readConfigFile(defaultConfigFile);
                return cfgFile instanceof Error ? undefined : this.#mergeConfigFiles([cfgFile], stopFolders);
            });
            if (configInfo) return configInfo;
        }

        const filename = config?.__importRef?.filename;
        return {
            config: config || {},
            urls: filename ? [filenameToUrl(filename)] : [],
            isSpecified: false,
            stopConfigSearchAt: calcFileConfigSearchStops(stopFolders, this.#rootUrl, !!config),
        };
    }

    /**
     * Load the request's config, for a request that has no reporter to report config errors.
     *
     * @param stopFolders - the resolved `--stop-config-search-at` folders.
     */
    async loadConfigOrThrow(configFile: BaseOptions['config'], stopFolders?: URL[] | undefined): Promise<ConfigInfo> {
        const configInfo = await this.loadConfig(configFile, stopFolders);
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
     * Call `load` to read and merge specified config files. At `low`, the loader is trusted until they are loaded.
     */
    async #loadSpecified<T>(load: () => Promise<T>): Promise<T> {
        if (this.#trustLevel !== 'low') return load();
        this.#loader.setIsTrusted(true);
        try {
            return await load();
        } finally {
            this.#loader.setIsTrusted(false);
        }
    }

    async #mergeConfigFiles(cfgFiles: CSpellConfigFile[], stopFolders: URL[] | undefined): Promise<ConfigInfo> {
        const config = await this.#loader.mergeConfigFilesWithImports(cfgFiles);
        return {
            config,
            urls: cfgFiles.map((cfgFile) => cfgFile.url),
            isSpecified: true,
            stopConfigSearchAt: calcFileConfigSearchStops(stopFolders, this.#rootUrl, false),
        };
    }

    async #readConfigHandleError(filename: string): Promise<CSpellConfigFile> {
        const result = await this.#readConfigFile(filename);
        if (!(result instanceof Error)) return result;
        const settings: CSpellSettingsWithSourceTrace = { __importRef: { filename, error: result } };
        return { url: urlForFailedConfig(filename), settings };
    }

    async #readConfigFile(filename: string): Promise<CSpellConfigFile | Error> {
        // The loader returns most errors, but throws for a malformed URL.
        return this.#loader
            .readConfigFile(filename)
            .catch((e) => new ImportError(`Failed to read config file: "${filename}"`, e));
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
        // Specified configs are read by a trusted loader at `low`, so its trust doesn't disable these.
        envSubstitution: context.trustLevel === 'full' ? context.envSubstitution : false,
        loadPnPFiles: context.trustLevel === 'full',
    });
    // The new loader has nothing to clear. This makes it import JavaScript configs under a new URL. Without that, Node.js
    // returns the module it loaded for an earlier request, even when the file has changed.
    loader.clearCachedSettingsFiles();
    return new RequestConfigLoader(loader, rootUrl, context.trustLevel);
}

/**
 * Determine the specified config files: `--config`, or else `CSPELL_CONFIG_PATH`.
 */
function determineSpecifiedConfigs(configFile: BaseOptions['config']): (string | CSpellConfigFile)[] {
    const configs = toConfigList(configFile);
    if (configs.length) return configs;
    const envConfigFile = getEnvironmentVariable(environmentKeys.CSPELL_CONFIG_PATH);
    // An empty environment variable counts as unset.
    return envConfigFile ? [envConfigFile] : [];
}

/**
 * Get a URL for the empty config that carries the error of a config file that couldn't be read.
 *
 * A malformed URL is treated as a relative path, because the config must have a URL.
 */
function urlForFailedConfig(filename: string): URL {
    try {
        return filenameToUrl(filename);
    } catch {
        return filenameToUrl(`./${filename}`);
    }
}

function toConfigList(configFile: BaseOptions['config']): (string | CSpellConfigFile)[] {
    if (configFile === undefined) return [];
    return Array.isArray(configFile) ? configFile : [configFile];
}
