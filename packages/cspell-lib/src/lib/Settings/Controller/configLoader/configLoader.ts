import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CSpellSettings, CSpellUserSettings, ImportFileRef, Source } from '@cspell/cspell-types';
import type { CacheStats } from '@streetsidesoftware/auto-resolve-map';
import { autoResolve, AutoResolveMap } from '@streetsidesoftware/auto-resolve-map';
import type { CSpellConfigFileReaderWriter, ICSpellConfigFile, IO, TextFile } from 'cspell-config-lib';
import { createReaderWriter, CSpellConfigFile, CSpellConfigFileWithErrors } from 'cspell-config-lib';
import { CSPELL_VFS_PROTOCOL, isUrlLike, toFileURL } from 'cspell-io';
import { URI } from 'vscode-uri';

import { onClearCache } from '../../../events/index.js';
import type { VFileSystem } from '../../../fileSystem.js';
import { getVirtualFS } from '../../../fileSystem.js';
import { srcDirectory } from '../../../pkg-info.mjs';
import { toError } from '../../../util/errors.js';
import type { FilePathError, PlaceholderIssue } from '../../../util/FilePathError.js';
import { formatPlaceholderIssue, PlaceholderSubstitutionError } from '../../../util/FilePathError.js';
import { logError, logWarning } from '../../../util/logger.js';
import { FileResolver } from '../../../util/resolveFile.js';
import { EnvSubstitution } from '../../../util/substituteEnv.js';
import {
    addTrailingSlash,
    cwdURL,
    relativeToCwd,
    resolveFileWithURL,
    toFileDirURL,
    toFilePathOrHref,
    toMessageFileName,
} from '../../../util/url.js';
import {
    configSettingsFileVersion0_2,
    currentSettingsFileVersion,
    defaultConfigFileModuleRef,
} from '../../constants.js';
import { getMergeStats, mergeSettings, toInternalSettings } from '../../CSpellSettingsServer.js';
import { _defaultSettings, _defaultSettingsBasis } from '../../DefaultSettings.js';
import { getGlobalConfig } from '../../GlobalSettings.js';
import { createCSpellSettingsInternal as csi } from '../../internal/index.js';
import { ConfigFileReadError, ImportError } from '../ImportError.js';
import type { LoaderResult } from '../pnpLoader.js';
import { pnpLoader } from '../pnpLoader.js';
import type { ConfigLoaderContext } from './ConfigLoaderContext.js';
import { isEnvSubstitutionEnabled, isEqualConfigLoaderContext } from './ConfigLoaderContext.js';
import { searchPlaces } from './configLocations.js';
import type { StopAtLocation } from './configSearch.js';
import { ConfigSearch } from './configSearch.js';
import { configErrorToRawSettings, configToRawSettings } from './configToRawSettings.js';
import { defaultSettings } from './defaultSettings.js';
import { extractImportRefs } from './extractImportErrors.js';
import { calculateRelativeGlobRoot, formatGlobRoot } from './globRoot.js';
import {
    calculateLegacyGlobRoot,
    LegacyGlobBehaviorWarning,
    shouldWarnAboutLegacyGlobs,
} from './legacyGlobBehavior.js';
import {
    normalizeCacheSettings,
    normalizeDictionaryDefs,
    normalizeGitignoreRoot,
    normalizeImport,
    normalizeLanguageSettings,
    normalizeOverrides,
    normalizeReporters,
    normalizeSettingsGlobs,
} from './normalizeRawSettings.js';
import type { PnPSettingsOptional } from './PnPSettings.js';
import { defaultPnPSettings, isEqualPnPSettings, normalizePnPSettings } from './PnPSettings.js';
import type { CSpellSettingsI, CSpellSettingsWST } from './types.js';

type StopLocation = URL | string | StopAtLocation;

export type StopSearchAt = StopLocation | readonly StopLocation[] | undefined;

type CSpellSettingsVersion = Exclude<CSpellUserSettings['version'], undefined>;
const supportedCSpellConfigVersions: CSpellSettingsVersion[] = [configSettingsFileVersion0_2];

const setOfSupportedConfigVersions = Object.freeze(new Set<string>(supportedCSpellConfigVersions));

export const sectionCSpell = 'cSpell';

export const defaultFileName = 'cspell.json';

interface ImportedConfigEntry {
    /** href of the configFile URL, this is the key to the cache. */
    href: string;
    /** The fileRef used. */
    fileRef: ImportFileRef;
    /** resolved config file */
    configFile: CSpellConfigFile | undefined;
    /** resolved settings */
    settings: CSpellSettingsI | undefined;
    isReady: boolean;
    /** Resolved when the settings have been fully resolved. */
    onReady: Promise<CSpellSettingsI>;
    /** Resolved when the config file has been loaded. */
    onConfigFileReady: Promise<CSpellConfigFile | Error>;
    /** Set of all references used to catch circular references */
    referencedSet: Set<string>;
}

export interface SearchForConfigFileOptions {
    /**
     * Directories where the search stops.
     *
     * - A path, a `URL`, or a {@link StopAtLocation} without `exclusive`, is inclusive: a configuration file in that
     *   directory is still found.
     * - A {@link StopAtLocation} with `exclusive: true` stops without looking in that directory.
     *
     * A URL that doesn't end in `/` is taken as a file, and the search stops at its directory.
     */
    stopSearchAt?: StopSearchAt;
}

export interface SearchForConfigOptions extends SearchForConfigFileOptions, PnPSettingsOptional {}

let defaultConfigLoader: ConfigLoaderInternal | undefined = undefined;

interface CacheMergeConfigFileWithImports {
    // cfgFile: CSpellConfigFile;
    pnpSettings: PnPSettingsOptional | undefined;
    referencedBy: string[] | undefined;
    result: Promise<CSpellSettingsI>;
}

export interface IConfigLoader {
    readSettingsAsync(
        filename: string | URL,
        relativeTo?: string | URL,
        pnpSettings?: PnPSettingsOptional,
    ): Promise<CSpellSettingsI>;

    /**
     * Read a cspell configuration file.
     * @param filenameOrURL - URL, relative path, absolute path, or package name.
     * @param relativeTo - optional URL, defaults to `pathToFileURL('./')`
     */
    readConfigFile(filenameOrURL: string | URL, relativeTo?: string | URL): Promise<CSpellConfigFile | Error>;

    searchForConfigFileLocation(searchFrom: URL | string | undefined): Promise<URL | undefined>;

    searchForConfigFile(searchFrom: URL | string | undefined): Promise<CSpellConfigFile | undefined>;

    /**
     * This is an alias for `searchForConfigFile` and `mergeConfigFileWithImports`.
     * @param searchFrom the directory / file URL to start searching from.
     * @param options - Optional settings including stop location and Yarn PnP configuration.
     * @returns the resulting settings
     */
    searchForConfig(
        searchFrom: URL | string | undefined,
        options?: SearchForConfigOptions,
    ): Promise<CSpellSettingsI | undefined>;

    resolveConfigFileLocation(filenameOrURL: string | URL, relativeTo?: string | URL): Promise<URL | undefined>;

    getGlobalSettingsAsync(): Promise<CSpellSettingsI>;

    /**
     * Get the default settings that come with cspell.
     *
     * They are loaded once per process. Clearing the loader's cache doesn't reload them. To reload them, use
     * {@link clearCaches}.
     *
     * @param useDefaultDictionaries - `false` leaves out the bundled dictionaries, the settings for each language and
     *   file type, and the default ignore patterns, such as those for URLs and email addresses. Default: `true`.
     */
    getDefaultSettings(useDefaultDictionaries?: boolean): Promise<CSpellSettingsI>;

    /**
     * The loader caches configuration files for performance. This method clears the cache.
     */
    clearCachedSettingsFiles(): void;

    /**
     * Resolve and merge the settings from the imports.
     * This will create a virtual configuration file that is used to resolve the settings.
     * @param settings - settings to resolve imports for
     * @param filename - the path / URL to the settings file. Used to resolve imports.
     */
    resolveSettingsImports(settings: CSpellUserSettings, filename: string | URL): Promise<CSpellSettingsI>;

    /**
     * Resolve imports and merge.
     * @param cfgFile - configuration file.
     * @param pnpSettings - optional settings related to Using Yarn PNP.
     */
    mergeConfigFileWithImports(
        cfgFile: ICSpellConfigFile,
        pnpSettings?: PnPSettingsOptional | undefined,
    ): Promise<CSpellSettingsI>;

    /**
     * Resolve the imports of each configuration file and merge the results in the order given.
     * Later files override earlier ones.
     * @param cfgFiles - configuration files to merge.
     */
    mergeConfigFilesWithImports(cfgFiles: readonly ICSpellConfigFile[]): Promise<CSpellSettingsI>;

    /**
     * Create an in memory CSpellConfigFile.
     * @param filename - URL to the file. Used to resolve imports.
     * @param settings - settings to use.
     */
    createCSpellConfigFile(filename: URL | string, settings: CSpellUserSettings): CSpellConfigFile;

    /**
     * Convert a ICSpellConfigFile into a CSpellConfigFile.
     * If cfg is a CSpellConfigFile, it is returned as is.
     * @param cfg - configuration file to convert.
     */
    toCSpellConfigFile(cfg: ICSpellConfigFile): CSpellConfigFile;

    /**
     * Unsubscribe from any events and dispose of any resources including caches.
     */
    dispose(): void;

    getStats(): Readonly<Record<string, Readonly<Record<string, number>>>>;

    readonly isTrusted: boolean;

    setIsTrusted(isTrusted: boolean): void;

    isTrustedUrl(url: URL): boolean;

    /**
     * Set what the run supplies to the loader, such as the root.
     * Cached configuration files are cleared when the context changes.
     */
    setContext(context: ConfigLoaderContext): void;
}

const defaultExtensions = ['.json', '.yaml', '.yml', '.jsonc', '.toml'];
const defaultJsExtensions = ['.js', '.cjs', '.mjs', '.ts', '.mts', '.cts'];
export const defaultExtensionsAll: string[] = [...defaultExtensions, ...defaultJsExtensions];

const trustedSearch: Map<string, readonly string[]> = new Map([
    ['*', defaultExtensions],
    ['file:', defaultExtensionsAll],
]);

const unTrustedSearch: Map<string, readonly string[]> = new Map([['*', defaultExtensions]]);

export class ConfigLoader implements IConfigLoader {
    /**
     * The default settings with the bundled configuration, shared by all loaders.
     *
     * The bundled inline dictionaries are cached by their word lists. A separate copy for each loader would build them
     * again.
     */
    static #sharedDefaultSettings: Promise<CSpellSettingsI> | undefined;

    /** Kept, so the settings this loader gives don't change when the shared ones are cleared. */
    #defaultSettings: Promise<CSpellSettingsI> | undefined;
    #onReady: Promise<void> | undefined;
    readonly fileResolver: FileResolver;
    #isTrusted = true;
    #context: ConfigLoaderContext;
    /** the href of known dictionary files that have been added to the cspell-vfs:// */
    #knownVirtualFiles = new Set<string>();

    /**
     * Use `createConfigLoader`
     */
    protected constructor(
        readonly fs: VFileSystem,
        context: ConfigLoaderContext = {},
    ) {
        this.#context = context;
        this.configSearch = new ConfigSearch(searchPlaces, trustedSearch, fs);
        this.cspellConfigFileReaderWriter = createReaderWriter(undefined, undefined, createIO(fs));
        this.fileResolver = new FileResolver(fs);
        this.subscribeToEvents();
    }

    /**
     * Resolved when the loader is ready to read files. The first use starts the setup.
     */
    get onReady(): Promise<void> {
        return (this.#onReady ??= this.init());
    }

    private subscribeToEvents() {
        this.toDispose.push(onClearCache(() => this.clearCachedSettingsFiles()));
    }

    protected cachedConfig: Map<string, ImportedConfigEntry> = new Map();
    protected cachedConfigFiles: Map<string, CSpellConfigFile> = new Map();
    protected cachedPendingConfigFile: AutoResolveMap<string, Promise<Error | CSpellConfigFile>> = new AutoResolveMap();
    protected cachedMergedConfig: WeakMap<CSpellConfigFile, CacheMergeConfigFileWithImports> = new WeakMap();
    protected cachedCSpellConfigFileInMemory: WeakMap<CSpellSettings, Map<string, CSpellConfigFile>> = new WeakMap();
    protected globalSettings: Promise<CSpellSettingsI> | undefined;
    protected cspellConfigFileReaderWriter: CSpellConfigFileReaderWriter;
    protected configSearch: ConfigSearch;
    protected stopSearchAtCache: WeakMap<SearchForConfigFileOptions, (URL | StopAtLocation)[]> = new WeakMap();

    protected toDispose: { dispose: () => void }[] = [];

    public async readSettingsAsync(
        filename: string | URL,
        relativeTo?: string | URL,
        pnpSettings?: PnPSettingsOptional,
    ): Promise<CSpellSettingsI> {
        const ref = await this.resolveFilename(filename, relativeTo || toFileDirURL('./'));
        const entry = this.importSettings(ref, pnpSettings || defaultPnPSettings, []);
        return entry.onReady;
    }

    public async readConfigFile(
        filenameOrURL: string | URL,
        relativeTo?: string | URL,
    ): Promise<CSpellConfigFile | Error> {
        await this.onReady;
        const ref = await this.resolveFilename(filenameOrURL.toString(), relativeTo || toFileDirURL('./'));
        const url = toFileURL(ref.filename);
        const href = url.href;
        if (ref.error) return new ConfigFileReadError(ref.filename, ref.error);
        const cached = this.cachedConfigFiles.get(href);
        if (cached) return cached;
        return this.cachedPendingConfigFile.getOrInsertComputed(href, async () => {
            try {
                const file = await this.cspellConfigFileReaderWriter.readConfig(href);
                this.cachedConfigFiles.set(href, file);
                // validateRawConfigVersion(file);
                return file;
            } catch (error) {
                // console.warn('Debug: %o', { href, error });
                return new ConfigFileReadError(ref.filename, error);
            } finally {
                setTimeout(() => this.cachedPendingConfigFile.delete(href), 1);
            }
        });
    }

    async searchForConfigFileLocation(
        searchFrom: URL | string | undefined,
        stopSearchAt?: readonly (URL | StopAtLocation)[] | undefined,
    ): Promise<URL | undefined> {
        const searchFromURL = (await this.#normalizeDirURL(searchFrom)) || cwdURL();
        return this.configSearch.searchForConfig(searchFromURL, stopSearchAt);
    }

    async searchForConfigFile(
        searchFrom: URL | string | undefined,
        stopSearchAt?: readonly (URL | StopAtLocation)[],
    ): Promise<CSpellConfigFile | CSpellConfigFileWithErrors | undefined> {
        const location = await this.searchForConfigFileLocation(searchFrom, stopSearchAt);
        if (!location) return undefined;
        const file = await this.readConfigFile(location);
        if (file instanceof Error) {
            return new CSpellConfigFileWithErrors(location, configErrorToRawSettings(file, location), file);
        }
        return file;
    }

    /**
     *
     * @param searchFrom the directory / file URL to start searching from.
     * @param options - Optional settings including stop location and Yarn PnP configuration.
     * @returns the resulting settings
     */
    async searchForConfig(
        searchFrom: URL | string | undefined,
        options?: SearchForConfigOptions,
    ): Promise<CSpellSettingsI | undefined> {
        const stopSearchAt = await this.#resolveStops(options);
        const configFile = await this.searchForConfigFile(searchFrom, stopSearchAt);
        if (!configFile) return undefined;
        if (configFile instanceof CSpellConfigFileWithErrors) {
            return toInternalSettings(configFile.settings);
        }
        return this.mergeConfigFileWithImports(configFile, options);
    }

    public getGlobalSettingsAsync(): Promise<CSpellSettingsI> {
        this.globalSettings ??= this.#loadGlobalSettings();
        return this.globalSettings;
    }

    async #loadGlobalSettings(): Promise<CSpellSettingsI> {
        const globalConfFile = await getGlobalConfig();
        const normalized = await this.mergeConfigFileWithImports(globalConfFile, undefined);
        normalized.id ??= 'global_config';
        return normalized;
    }

    public getDefaultSettings(useDefaultDictionaries = true): Promise<CSpellSettingsI> {
        if (!useDefaultDictionaries) return Promise.resolve(_defaultSettingsBasis);
        this.#defaultSettings ??= ConfigLoader.#sharedDefaultSettings ??= ConfigLoader.#loadDefaultSettings();
        return this.#defaultSettings;
    }

    /**
     * Uses a loader of its own, so the result doesn't depend on the file system, trust or context of the loader that is
     * asked.
     */
    static async #loadDefaultSettings(): Promise<CSpellSettingsI> {
        const loader = new ConfigLoader(getVirtualFS().fs);
        try {
            const bundled = await loader.readSettingsAsync(defaultConfigFileModuleRef, srcDirectory);
            const settings = mergeSettings(_defaultSettings, bundled);
            if (bundled.name !== undefined) {
                settings.name = bundled.name;
            } else {
                delete settings.name;
            }
            return settings;
        } finally {
            loader.dispose();
        }
    }

    /**
     * Clear the shared default settings. A loader that already has them keeps them until its own cache is cleared.
     */
    static clearDefaultSettings(): void {
        ConfigLoader.#sharedDefaultSettings = undefined;
    }

    public clearCachedSettingsFiles(): void {
        this.globalSettings = undefined;
        this.#defaultSettings = undefined;
        this.cachedConfig.clear();
        this.cachedConfigFiles.clear();
        this.configSearch.clearCache();
        this.cachedPendingConfigFile.clear();
        this.cspellConfigFileReaderWriter.clearCachedFiles();
        this.cachedMergedConfig = new WeakMap();
        this.cachedCSpellConfigFileInMemory = new WeakMap();
        this.stopSearchAtCache = new WeakMap();
        this.#knownVirtualFiles.clear();
    }

    /**
     * Resolve and merge the settings from the imports.
     * @param settings - settings to resolve imports for
     * @param filename - the path / URL to the settings file. Used to resolve imports.
     */
    resolveSettingsImports(settings: CSpellUserSettings, filename: string | URL): Promise<CSpellSettingsI> {
        const settingsFile = this.createCSpellConfigFile(filename, settings);
        return this.mergeConfigFileWithImports(settingsFile, settings);
    }

    protected async init(): Promise<void> {
        await this.resolveDefaultConfig();
    }

    protected async resolveDefaultConfig(): Promise<URL> {
        const r = await this.fileResolver.resolveFile(defaultConfigFileModuleRef, srcDirectory);
        const url = toFileURL(r.filename);
        // The `node_modules` folder that contains `@cspell/cspell-bundled-dicts`. In this repo, it is the repo root.
        const baseUrl = new URL('../..', url);
        this.cspellConfigFileReaderWriter.setTrustedUrls([baseUrl]);
        return url;
    }

    /**
     * @param fileRef - the config file to import.
     * @param pnpSettings - the Plug'n'Play settings.
     * @param backReferences - the config files that import it.
     * @param raw - the raw name, if it had a substitution.
     */
    protected importSettings(
        fileRef: ImportFileRef,
        pnpSettings: PnPSettingsOptional | undefined,
        backReferences: string[],
        raw?: string,
    ): ImportedConfigEntry {
        const url = toFileURL(fileRef.filename);
        const cacheKey = url.href;
        const cachedImport = this.cachedConfig.get(cacheKey);
        if (cachedImport) {
            backReferences.forEach((ref) => cachedImport.referencedSet.add(ref));
            return cachedImport;
        }

        if (fileRef.error) {
            const settings = csi({
                __importRef: fileRef,
                source: { name: fileRef.filename, filename: fileRef.filename },
            });
            const importedConfig: ImportedConfigEntry = {
                href: cacheKey,
                fileRef,
                configFile: undefined,
                settings,
                isReady: true,
                onReady: Promise.resolve(settings),
                onConfigFileReady: Promise.resolve(fileRef.error),
                referencedSet: new Set(backReferences),
            };
            this.cachedConfig.set(cacheKey, importedConfig);
            return importedConfig;
        }

        const source: Source = {
            name: fileRef.filename,
            filename: fileRef.filename,
        };

        const mergeImports = (cfgFile: CSpellConfigFile | Error) => {
            if (cfgFile instanceof Error) {
                fileRef.error = cfgFile;
                return csi({ __importRef: fileRef, source });
            }
            return this.mergeConfigFileWithImports(cfgFile, pnpSettings, backReferences);
        };

        const referencedSet = new Set(backReferences);
        const onConfigFileReady = onConfigFileReadyFixUp(
            raw ? this.#readImport(fileRef.filename, raw) : this.readConfigFile(fileRef.filename),
        );

        const importedConfig: ImportedConfigEntry = {
            href: cacheKey,
            fileRef,
            configFile: undefined,
            settings: undefined,
            isReady: false,
            onReady: onReadyFixUp(onConfigFileReady.then(mergeImports)),
            onConfigFileReady,
            referencedSet,
        };

        this.cachedConfig.set(cacheKey, importedConfig);
        return importedConfig;

        async function onReadyFixUp(pSettings: Promise<CSpellSettingsI>): Promise<CSpellSettingsI> {
            const settings = await pSettings;
            settings.source ??= source;
            settings.__importRef ??= fileRef;
            importedConfig.isReady = true;
            importedConfig.settings = settings;
            return settings;
        }

        async function onConfigFileReadyFixUp(
            pCfgFile: Promise<CSpellConfigFile | Error>,
        ): Promise<CSpellConfigFile | Error> {
            const cfgFile = await pCfgFile;
            if (cfgFile instanceof Error) {
                importedConfig.fileRef.error = cfgFile;
                return cfgFile;
            }
            source.name = cfgFile.settings.name || source.name;
            importedConfig.configFile = cfgFile;
            return cfgFile;
        }
    }

    private async setupPnp(cfgFile: CSpellConfigFile, pnpSettings: PnPSettingsOptional | undefined): Promise<void> {
        if (!this.#isTrusted) return;
        if (!pnpSettings?.usePnP || pnpSettings === defaultPnPSettings) return;
        if (cfgFile.url.protocol !== 'file:') return;

        // Try to load any .pnp files before reading dictionaries or other config files.
        const { usePnP = pnpSettings.usePnP, pnpFiles = pnpSettings.pnpFiles } = cfgFile.settings;
        const pnpSettingsToUse: PnPSettingsOptional = normalizePnPSettings({ usePnP, pnpFiles });
        const pathToSettingsDir = new URL('.', cfgFile.url);
        await loadPnP(pnpSettingsToUse, pathToSettingsDir);
    }

    public mergeConfigFileWithImports(
        cfg: ICSpellConfigFile,
        pnpSettings: PnPSettingsOptional | undefined,
        referencedBy?: string[] | undefined,
    ): Promise<CSpellSettingsI> {
        const cfgFile = this.toCSpellConfigFile(cfg);
        const cached = this.cachedMergedConfig.get(cfgFile);
        if (cached && cached.referencedBy === referencedBy && isEqualPnPSettings(cached.pnpSettings, pnpSettings)) {
            return cached.result;
        }
        // console.warn('missing cache %o', cfgFile.url.href);

        const pnp: PnPSettingsOptional = {
            usePnP: cfg.settings.usePnP ?? pnpSettings?.usePnP ?? !!process.versions.pnp,
            pnpFiles: cfg.settings.pnpFiles ?? pnpSettings?.pnpFiles,
        };

        const result = this._mergeConfigFileWithImports(cfgFile, pnp, referencedBy);
        // Copy the values. The caller can change its object and its list later.
        const mergedWith = { usePnP: pnpSettings?.usePnP, pnpFiles: pnpSettings?.pnpFiles?.slice() };
        this.cachedMergedConfig.set(cfgFile, { pnpSettings: mergedWith, referencedBy, result });
        return result;
    }

    public async mergeConfigFilesWithImports(cfgFiles: readonly ICSpellConfigFile[]): Promise<CSpellSettingsI> {
        const settings = await Promise.all(
            cfgFiles.map((cfgFile) => this.mergeConfigFileWithImports(cfgFile, undefined)),
        );
        if (!settings.length) return csi({});
        return settings.reduce((merged, next) => mergeSettings(merged, next));
    }

    private async _mergeConfigFileWithImports(
        cfgFile: CSpellConfigFile,
        pnpSettings: PnPSettingsOptional | undefined,
        referencedBy: string[] = [],
    ): Promise<CSpellSettingsI> {
        const env = new EnvSubstitution(cfgFile.url, this.#isTrusted && isEnvSubstitutionEnabled(this.#context));
        let importedSettings: CSpellUserSettings[] = [];
        try {
            await this.setupPnp(cfgFile, pnpSettings);
            importedSettings = await this.#loadImports(cfgFile, env, pnpSettings, referencedBy);
            const cfg = await this.mergeImports(cfgFile, env, importedSettings);
            if (env.errors.length) return rejectConfigFile(cfgFile.url, importedSettings, env.errors);
            await this.registerVirtualFiles(cfg);
            return cfg;
        } catch (error) {
            // The path errors found before the error are reported with it.
            return rejectConfigFile(cfgFile.url, importedSettings, env.errors, error);
        }
    }

    /**
     * @param cfgFile - the config file that imports them.
     * @param env - replaces `${env:NAME}` in the import paths.
     * @param pnpSettings - the Plug'n'Play settings.
     * @param referencedBy - the config files that import `cfgFile`.
     * @returns the settings of each imported config file.
     */
    async #loadImports(
        cfgFile: CSpellConfigFile,
        env: EnvSubstitution,
        pnpSettings: PnPSettingsOptional | undefined,
        referencedBy: string[],
    ): Promise<CSpellUserSettings[]> {
        const href = cfgFile.url.href;

        const referencedSet = new Set(referencedBy);
        const imports = normalizeImport(cfgFile.settings.import).flatMap((raw) => {
            const name = env.substitute(raw);
            return name === undefined ? [] : [{ name, raw: name === raw ? undefined : raw }];
        });

        const __imports = await Promise.all(
            imports.map(({ name, raw }) => this.resolveFilename(name, cfgFile.url, raw)),
        );

        const toImport = __imports.map((ref, i) =>
            this.importSettings(ref, pnpSettings, [...referencedBy, href], imports[i].raw),
        );

        // Add ourselves to the import sources.
        toImport.forEach((entry) => {
            entry.referencedSet.add(href);
        });

        const pendingImports: (Promise<CSpellSettingsI> | CSpellUserSettings)[] = toImport.map((entry) => {
            // Detect circular references, return raw settings if circular.
            return referencedSet.has(entry.href)
                ? entry.settings || configToRawSettings(entry.configFile)
                : entry.onReady;
        });

        return Promise.all(pendingImports);
    }

    /**
     * normalizeSettings handles correcting all relative paths, anchoring globs, and importing other config files.
     * @param cfgFile - the config file.
     * @param env - replaces `${env:NAME}` in the paths of the config file.
     * @param importedSettings - the settings of the config files it imports.
     */
    protected async mergeImports(
        cfgFile: CSpellConfigFile,
        env: EnvSubstitution,
        importedSettings: CSpellUserSettings[],
    ): Promise<CSpellSettingsI> {
        const rawSettings = configToRawSettings(cfgFile);

        const url = cfgFile.url;
        if (rawSettings.__importRef && shouldWarnAboutLegacyGlobs(rawSettings, url, this.#context)) {
            rawSettings.__importRef = { ...rawSettings.__importRef, warnings: [new LegacyGlobBehaviorWarning(url)] };
        }
        const fileRef = rawSettings.__importRef;
        const source = rawSettings.source;

        assert(source);

        // Fix up dictionaryDefinitions
        const settings = {
            version: defaultSettings.version,
            ...rawSettings,
            globRoot: resolveGlobRoot(rawSettings, cfgFile.url, this.#context),
            languageSettings: normalizeLanguageSettings(rawSettings.languageSettings),
        };

        const normalizedDictionaryDefs = normalizeDictionaryDefs(settings, url, env);
        const normalizedSettingsGlobs = normalizeSettingsGlobs(settings, url);
        const normalizedOverrides = normalizeOverrides(settings, url, env);
        // The local files that replaced dictionary paths name must exist.
        await env.checkFiles(this.fs);
        const normalizedReporters = await normalizeReporters(settings, url, env);
        const normalizedGitignoreRoot = normalizeGitignoreRoot(settings, url);
        const normalizedCacheSettings = normalizeCacheSettings(settings, url);

        const fileSettings: CSpellSettingsI = csi({
            ...settings,
            source,
            ...normalizedDictionaryDefs,
            ...normalizedSettingsGlobs,
            ...normalizedOverrides,
            ...normalizedReporters,
            ...normalizedGitignoreRoot,
            ...normalizedCacheSettings,
        } as Partial<CSpellSettingsI>);
        if (!importedSettings.length) {
            return fileSettings;
        }

        const mergedImportedSettings = importedSettings.reduce((a, b) => mergeSettings(a, b));
        const finalizeSettings = mergeSettings(mergedImportedSettings, fileSettings);
        finalizeSettings.name = settings.name || finalizeSettings.name || '';
        finalizeSettings.id = settings.id || finalizeSettings.id || '';
        if (fileRef) {
            finalizeSettings.__importRef = fileRef;
        }
        return finalizeSettings;
    }

    registerVirtualFiles(settings: CSpellSettings): Promise<void> {
        if (!settings.vfs) return Promise.resolve();
        const entries = Object.entries(settings.vfs);
        const waitFor: Promise<unknown>[] = [];
        for (const [href, entry] of entries) {
            if (this.#knownVirtualFiles.has(href)) continue;
            assert(href.startsWith(CSPELL_VFS_PROTOCOL + '///'), `Invalid virtual file URL: ${href}`);
            const url = toFileURL(href);
            let content = entry.data;
            if (typeof content === 'string' && entry.encoding === 'base64') {
                content = Buffer.from(content, 'base64');
            }
            waitFor.push(this.fs.writeFile({ url, content }).then(() => this.#knownVirtualFiles.add(href)));
        }
        return Promise.all(waitFor).then(() => undefined);
    }

    createCSpellConfigFile(filename: URL | string, settings: CSpellUserSettings): CSpellConfigFile {
        const url = toFileURL(filename);
        const map = autoResolve(
            this.cachedCSpellConfigFileInMemory,
            settings,
            () => new Map<string, CSpellConfigFile>(),
        );
        return autoResolve(map, url.href, () =>
            this.cspellConfigFileReaderWriter.toCSpellConfigFile({ url, settings }),
        );
    }

    toCSpellConfigFile(cfg: ICSpellConfigFile): CSpellConfigFile {
        if (cfg instanceof CSpellConfigFile) return cfg;
        return this.createCSpellConfigFile(cfg.url, cfg.settings);
    }

    dispose(): void {
        while (this.toDispose.length) {
            try {
                this.toDispose.pop()?.dispose();
            } catch (e) {
                logError(e);
            }
        }
    }

    getStats(): {
        cacheMergeListUnique: Readonly<CacheStats>;
        cacheMergeLists: Readonly<CacheStats>;
    } {
        return { ...getMergeStats() };
    }

    async resolveConfigFileLocation(filenameOrURL: string | URL, relativeTo: string | URL): Promise<URL | undefined> {
        const r = await this.fileResolver.resolveFile(filenameOrURL, relativeTo);
        return r.found ? toFileURL(r.filename) : undefined;
    }

    /**
     * @param filename - the name of the config file.
     * @param relativeTo - where to resolve it from.
     * @param raw - the raw name, if it had a substitution.
     */
    private async resolveFilename(
        filename: string | URL,
        relativeTo: string | URL,
        raw?: string,
    ): Promise<ImportFileRef> {
        if (filename instanceof URL) return { filename: toFilePathOrHref(filename) };
        if (isUrlLike(filename)) {
            const ref: ImportFileRef = { filename: toFilePathOrHref(filename) };
            // A local file that a replaced name gives must exist, like a local import found by name.
            if (raw && (await isMissingLocalFile(this.fs, toFileURL(filename)))) {
                ref.error = new ConfigurationLoaderFailedToResolveError(raw, relativeTo);
            }
            return ref;
        }

        const r = await this.fileResolver.resolveFile(filename, relativeTo);

        // The warning shows the name after the substitution.
        if (r.warning && !raw) {
            logWarning(r.warning);
        }

        return {
            filename: r.filename.startsWith('file:/') ? fileURLToPath(r.filename) : r.filename,
            error: r.found ? undefined : new ConfigurationLoaderFailedToResolveError(raw ?? filename, relativeTo),
        };
    }

    /**
     * Read a config file imported by a name with an `${env:NAME}` substitution.
     * A local file was found when it was resolved, so its read error is kept. Any other read error names the import by
     * its raw name, without its cause.
     */
    async #readImport(filename: string, raw: string): Promise<CSpellConfigFile | Error> {
        const file = await this.readConfigFile(filename);
        if (!(file instanceof Error) || toFileURL(filename).protocol === 'file:') return file;
        return new ImportError(`Failed to read config file: "${raw}"`);
    }

    get isTrusted(): boolean {
        return this.#isTrusted;
    }

    setIsTrusted(isTrusted: boolean): void {
        this.#isTrusted = isTrusted;
        this.clearCachedSettingsFiles();
        this.configSearch = new ConfigSearch(searchPlaces, isTrusted ? trustedSearch : unTrustedSearch, this.fs);
        this.cspellConfigFileReaderWriter.setUntrustedExtensions(isTrusted ? [] : defaultJsExtensions);
    }

    setContext(context: ConfigLoaderContext): void {
        if (isEqualConfigLoaderContext(this.#context, context)) return;
        this.#context = context;
        this.clearCachedSettingsFiles();
    }

    public isTrustedUrl(url: URL): boolean {
        if (!this.#isTrusted) {
            const ext = path.extname(url.pathname).toLowerCase();
            if (defaultJsExtensions.includes(ext)) return false;
        }
        return this.cspellConfigFileReaderWriter.isTrusted(url);
    }

    async #resolveStops(options: SearchForConfigOptions | undefined): Promise<(URL | StopAtLocation)[] | undefined> {
        if (!options?.stopSearchAt) return undefined;
        const cached = this.stopSearchAtCache.get(options);
        if (cached) return cached;

        const stops = await Promise.all([options.stopSearchAt].flat().map((stop) => this.#resolveStop(stop)));
        this.stopSearchAtCache.set(options, stops);
        return stops;
    }

    async #resolveStop(stop: StopLocation): Promise<URL | StopAtLocation> {
        return typeof stop === 'string' || stop instanceof URL ? this.#normalizeDirURL(stop) : stop;
    }

    async #normalizeDirURL(input: URL | string): Promise<URL>;
    async #normalizeDirURL(input: URL | string | undefined): Promise<URL | undefined>;
    async #normalizeDirURL(input: URL | string | undefined): Promise<URL | undefined> {
        if (!input) return undefined;
        const url = toFileURL(input, cwdURL());
        if (url.pathname.endsWith('/')) return url;
        if (input instanceof URL) return new URL('.', url);
        if (
            typeof input === 'string' &&
            !isUrlLike(input) &&
            url.protocol === 'file:' &&
            (await isDirectory(this.fs, url))
        ) {
            return addTrailingSlash(url);
        }
        return new URL('.', url);
    }
}

onClearCache(() => ConfigLoader.clearDefaultSettings());

class ConfigLoaderInternal extends ConfigLoader {
    constructor(vfs: VFileSystem, context?: ConfigLoaderContext) {
        super(vfs, context);
    }

    get _cachedFiles(): Map<string, ImportedConfigEntry> {
        return this.cachedConfig;
    }
}

export function loadPnP(pnpSettings: PnPSettingsOptional, searchFrom: URL): Promise<LoaderResult> {
    if (!pnpSettings.usePnP) {
        return Promise.resolve(undefined);
    }
    const loader = pnpLoader(pnpSettings.pnpFiles);
    return loader.load(searchFrom);
}

function resolveGlobRoot(settings: CSpellSettingsWST, urlSettingsFile: URL, context: ConfigLoaderContext): string {
    const urlSettingsFileDir = new URL('.', urlSettingsFile);
    const uriSettingsFileDir = URI.parse(urlSettingsFileDir.href);
    const rawRoot =
        settings.globRoot ?? calculateLegacyGlobRoot(settings, context) ?? calculateRelativeGlobRoot(urlSettingsFile);

    const globRoot =
        rawRoot.startsWith('${cwd}') || rawRoot.startsWith('${root}')
            ? rawRoot
            : resolveFileWithURL(rawRoot, new URL(uriSettingsFileDir.toString()));

    return typeof globRoot === 'string' ? globRoot : formatGlobRoot(globRoot);
}

function validationMessage(msg: string, url: URL) {
    return msg + `\n  File: "${toMessageFileName(url)}"`;
}

function validateRawConfigVersion(config: CSpellConfigFile): void {
    const { version } = config.settings;

    if (version === undefined) return;

    if (typeof version !== 'string') {
        logError(validationMessage(`Unsupported config file version: "${version}", string expected`, config.url));
        return;
    }

    if (setOfSupportedConfigVersions.has(version)) return;

    if (!/^\d+(\.\d+)*$/.test(version)) {
        logError(validationMessage(`Unsupported config file version: "${version}"`, config.url));
        return;
    }

    const msg =
        version > currentSettingsFileVersion
            ? `Newer config file version found: "${version}". Supported version is "${currentSettingsFileVersion}"`
            : `Legacy config file version found: "${version}", upgrade to "${currentSettingsFileVersion}"`;

    logWarning(validationMessage(msg, config.url));
}

function createConfigLoaderInternal(fs?: VFileSystem, context?: ConfigLoaderContext) {
    return new ConfigLoaderInternal(fs ?? getVirtualFS().fs, context);
}

/**
 * Create a config loader with its own caches.
 * @param fs - Default: the shared virtual file system.
 * @param context - Default: no root.
 */
export function createConfigLoader(fs?: VFileSystem, context?: ConfigLoaderContext): IConfigLoader {
    return createConfigLoaderInternal(fs, context);
}

export function getDefaultConfigLoaderInternal(): ConfigLoaderInternal {
    if (defaultConfigLoader) return defaultConfigLoader;

    return (defaultConfigLoader = createConfigLoaderInternal());
}

function createIO(fs: VFileSystem): IO {
    const readFile = (url: URL) => fs.readFile(url).then((file) => ({ url: file.url, content: file.getText() }));
    const writeFile = (file: TextFile) => fs.writeFile(file);
    return {
        readFile,
        writeFile,
    };
}

async function isDirectory(fs: VFileSystem, path: URL): Promise<boolean> {
    try {
        return (await fs.stat(path)).isDirectory();
    } catch {
        return false;
    }
}

/**
 * A local file, without its query or fragment, that doesn't exist. A URL that isn't a local file isn't checked.
 */
async function isMissingLocalFile(fs: VFileSystem, url: URL): Promise<boolean> {
    if (url.protocol !== 'file:') return false;
    try {
        return !(await fs.stat(new URL(url.pathname, url))).isFile();
    } catch {
        return true;
    }
}

/**
 * The rejected config file keeps what it imports, so their errors are reported too.
 * @param url - the config file.
 * @param imported - the settings of the config files it imports.
 * @param errors - the problem with each path.
 * @param thrown - the error that stopped the config file from loading, if any.
 */
function rejectConfigFile(
    url: URL,
    imported: CSpellUserSettings[],
    errors: readonly FilePathError[],
    thrown?: unknown,
): CSpellSettingsI {
    const rejected = configErrorToRawSettings(new ConfigFileRejectedError(url, errors, thrown), url);
    const imports = imported.flatMap((settings) => extractImportRefs(settings));
    if (!imports.length) return toInternalSettings(rejected);
    return toInternalSettings({ ...rejected, __imports: new Map(imports.map((ref) => [ref.filename, ref])) });
}

export class ConfigurationLoaderError extends Error {
    declare readonly configurationFile?: string;
    declare readonly relativeTo?: string | URL | undefined;

    constructor(message: string, configurationFile?: string, relativeTo?: string | URL | undefined, cause?: unknown) {
        super(message);
        this.name = 'Configuration Loader Error';
        // Not enumerable, so a display of the error leaves them out.
        Object.defineProperties(this, {
            configurationFile: { value: configurationFile },
            relativeTo: { value: relativeTo },
        });
        if (cause) {
            this.cause = cause;
        }
    }
}

export class ConfigurationLoaderFailedToResolveError extends ConfigurationLoaderError {
    declare readonly configurationFile: string;
    declare readonly relativeTo: string | URL;

    constructor(configurationFile: string, relativeTo: string | URL, cause?: unknown) {
        const relSource = relativeToCwd(relativeTo);

        const message = `Failed to resolve configuration file: "${configurationFile}" referenced from "${relSource}"`;
        super(message, configurationFile, relativeTo, cause);
        // this.name = 'Configuration Loader Error';
    }
}

/**
 * A config file rejected because of the paths in it, or because an error stopped it from loading.
 */
export class ConfigFileRejectedError extends ConfigurationLoaderError {
    /**
     * @param configFile - the config file.
     * @param errors - the problem with each path, in the order they were found.
     * @param cause - the error that stopped the config file from loading, if any.
     */
    constructor(
        configFile: URL,
        readonly errors: readonly FilePathError[],
        cause?: unknown,
    ) {
        const source = relativeToCwd(configFile);
        super(rejectedMessage(source, errors, cause), toFilePathOrHref(configFile), undefined, cause);
    }
}

/**
 * Each path and each placeholder is listed once. A list with no entries is left out.
 */
function rejectedMessage(source: string, errors: readonly FilePathError[], cause: unknown): string {
    const placeholderPaths = new Set<string>();
    const issues = new Map<string, PlaceholderIssue>();
    const otherPaths = new Map<string, string>();
    for (const error of errors) {
        if (error instanceof PlaceholderSubstitutionError) {
            placeholderPaths.add(error.rawPath);
            for (const issue of error.issues) issues.set(issue.name, issue);
        } else if (!otherPaths.has(error.rawPath)) {
            otherPaths.set(error.rawPath, error.message);
        }
    }
    const sections: string[] = [];
    if (placeholderPaths.size) {
        sections.push(
            listSection(
                `Failed to resolve placeholders in "${source}", in the following paths:`,
                [...placeholderPaths].map((rawPath) => `"${rawPath}"`),
            ),
            listSection('Failed to resolve placeholders:', [...issues.values()].map(formatPlaceholderIssue)),
        );
    }
    if (otherPaths.size) {
        sections.push(
            listSection(
                `Failed to resolve paths in "${source}":`,
                [...otherPaths].map(([rawPath, reason]) => `"${rawPath}" - ${reason}`),
            ),
        );
    }
    if (cause !== undefined) {
        sections.push(listSection(`Failed to load "${source}":`, [toError(cause).message]));
    }
    return sections.join('\n\n');
}

function listSection(heading: string, items: string[]): string {
    return [heading, ...items.map((item) => `- ${item}`)].join('\n');
}

export const __testing__: {
    validateRawConfigVersion: typeof validateRawConfigVersion;
    resolveGlobRoot: typeof resolveGlobRoot;
} = {
    validateRawConfigVersion,
    resolveGlobRoot,
};
