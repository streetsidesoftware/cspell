import type { CSpellVFS } from './cspell-vfs.js';
import type { ReportingConfiguration, UnknownWordsConfiguration } from './CSpellReporter.js';
import type { CSpellSettingsValidation } from './CSpellValidation.js';
import type { DictionaryDefinition, DictionaryReference } from './DictionaryDefinition.js';
import type { Features } from './features.js';
import type { InlineDictionary } from './InlineDictionary.js';
import type { ParserName } from './Parser/index.js';
import type { CSpellSettingsPlugins } from './Plugin/index.js';
import type { SubstitutionDefinitions, Substitutions } from './Substitutions.js';
import type { Serializable } from './types.js';
import type { WordSegmentationSettings } from './WordSegmentation.js';

/**
 * These settings come from user and workspace settings.
 */
export type CSpellPackageSettings = CSpellUserSettings;

export type CSpellUserSettings = CSpellSettings;

export interface CSpellSettings extends FileSettings, LegacySettings {}

export interface ImportFileRef {
    /** filename or URL */
    filename: string;
    error?: Error | undefined;
    /**
     * Problems found while loading the file that don't stop it from being used.
     */
    readonly warnings?: readonly ImportFileWarning[] | undefined;
    referencedBy?: Source[];
}

/**
 * A problem found while loading a config file that doesn't stop it from being used.
 */
export interface ImportFileWarning {
    /** Names the kind of warning, such as `legacy-glob-behavior`, so a caller can recognize it. */
    readonly code: string;
    /** The message to show the user. */
    readonly message: string;
}

export interface CSpellSettingsWithSourceTrace extends CSpellSettings {
    source?: Source | undefined;
    __importRef?: ImportFileRef;
    __imports?: Map<string, ImportFileRef>;
}

export interface AdvancedCSpellSettingsWithSourceTrace
    extends CSpellSettingsWithSourceTrace, ExperimentalFileSettings {}

export interface FileSettings extends ExtendableSettings, CommandLineSettings {
    /**
     * Url to JSON Schema
     * @default "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json"
     */
    $schema?: string;

    /**
     * Configuration format version of the settings file.
     *
     * This controls how the settings in the configuration file behave.
     *
     * @default "0.2"
     */
    version?: Version;

    /** Words to add to global dictionary -- should only be in the user config file. */
    userWords?: string[];

    /**
     * Allows this configuration to inherit configuration for one or more other files.
     *
     * See [Importing / Extending Configuration](https://cspell.org/configuration/imports/) for more details.
     */
    import?: FsPath | FsPath[];

    /**
     * The folder that the globs in this configuration are relative to.
     *
     * Default: the folder that holds this configuration file, with these exceptions:
     * - A configuration file directly in a `.config` or `.vscode` folder: the folder that holds `.config` or `.vscode`.
     * - A configuration file with version 0.1: `${root}` when a root folder is given, or else `${cwd}`.
     *
     * A relative path is relative to the folder that holds this configuration file.
     *
     * Special values:
     * - `${root}` - the root folder: the folder given with `--root` or the `CSPELL_ROOT`
     *   environment variable, or else the current working directory. Use it rather than `${cwd}` in most cases.
     * - `${cwd}` - the current working directory, even when a root folder is given.
     * - `.` - the folder that holds this configuration file.
     *
     * Setting `globRoot` does not change the glob root of imported configurations.
     */
    globRoot?: FSPathResolvable;

    /**
     * Glob patterns of files to be checked.
     *
     * Glob patterns are relative to the `globRoot` of the configuration file that defines them.
     */
    files?: Glob[];

    /**
     * Enable scanning files and directories beginning with `.` (period).
     *
     * By default, CSpell does not scan `hidden` files.
     *
     * @default false
     */
    enableGlobDot?: boolean;

    // cspell:ignore EDITMSG
    /**
     * Glob patterns of files to be ignored.
     *
     * Glob patterns are relative to the {@link globRoot} of the configuration file that defines them.
     *
     * The default is `[]`.
     * Separately, the `cspell` command line skips `node_modules/**` unless `--exclude` is given.
     */
    ignorePaths?: Glob[];

    /**
     * Skip well-known files that are not meant to be spell checked, such as git's own files and nested git worktrees.
     *
     * Each preset is enabled with `true` and disabled with `false`. A preset that is not set keeps its default.
     *
     * Example: check git's own files again.
     *
     * ```json
     * "ignorePathPresets": { "git": false }
     * ```
     *
     * @since 10.5.0
     */
    ignorePathPresets?: IgnorePathPresets;

    /**
     * Prevents searching for local configuration when checking individual documents.
     *
     * @default false
     */
    noConfigSearch?: boolean;

    /**
     * Indicate that the configuration file should not be modified.
     * This is used to prevent tools like the VS Code Spell Checker from
     * modifying the file to add words and other configuration.
     *
     * @default false
     */
    readonly?: boolean;

    /**
     * Define which reports to use.
     * `default` - is a special name for the default cli reporter.
     *
     * Examples:
     * - `["default"]` - to use the default reporter
     * - `["@cspell/cspell-json-reporter"]` - use the cspell JSON reporter.
     * - `[["@cspell/cspell-json-reporter", { "outFile": "out.json" }]]`
     * - `[ "default", ["@cspell/cspell-json-reporter", { "outFile": "out.json" }]]` - Use both the default reporter and the cspell-json-reporter.
     *
     * @default ["default"]
     */
    reporters?: ReporterSettings[];

    /**
     * Tells the spell checker to load `.gitignore` files and skip files that match the globs in the `.gitignore` files found.
     * @default false
     */
    useGitignore?: boolean;

    /**
     * Tells the spell checker to stop searching for `.gitignore` files when it reaches a matching root.
     */
    gitignoreRoot?: FsPath | FsPath[];

    /**
     * Verify that the in-document directives are correct.
     */
    validateDirectives?: boolean;

    /**
     * Files to add to the CSpell Virtual File System.
     *
     * They can be referenced using `cspell-vfs:///<module>/<path-to-file>/<file-name>` URLs.
     *
     * They can be referenced in the `path` field of dictionary definitions.
     *
     * @since 9.7.0
     * @stability experimental
     */
    vfs?: CSpellVFS | undefined;

    /**
     * Configure CSpell features.
     *
     * @since 5.16.0
     */
    features?: Features;

    /**
     * Specify compatible engine versions.
     *
     * This allows dictionaries and other components to specify the versions of engines (like cspell) they are compatible with.
     *
     * It does not enforce compatibility, it is up to the client to use this information as needed.
     *
     * @since 9.6.3
     */
    engines?: CompatibleEngineVersions;
}

/**
 * Presets of files to skip. Each one is enabled or disabled on its own.
 */
export interface IgnorePathPresets {
    /**
     * Skip git's own files inside the root folder:
     * - a file named `.git`, which git puts in a worktree or a submodule
     * - everything inside a `.git` folder, except git's message files
     *
     * Files outside the root folder are not skipped. For example, a submodule's commit message is in the parent
     * repository's `.git` folder.
     *
     * Git's message files stay checked, so a `commit-msg` hook can spell check the commit message. They are the files
     * whose names end in `MSG`, such as `COMMIT_EDITMSG`, `MERGE_MSG`, and `TAG_EDITMSG`, and `EDIT_DESCRIPTION`.
     * They are kept in two places:
     * - directly inside a `.git` folder
     * - directly inside a linked worktree's folder in `.git/worktrees`
     *
     * @default true
     */
    git?: boolean;

    /**
     * Skip git worktrees inside the root folder, such as `.worktrees/feature`. A worktree is another checkout of the
     * same repository, often of another branch.
     *
     * The worktrees are found in the repository's own records, in `.git/worktrees`, so finding them does not search
     * the folders. Only the worktrees of the repository that holds the root folder are skipped. Submodules and other
     * repositories inside the root folder are still checked.
     *
     * When the root folder is inside a worktree, that worktree's files are still checked.
     *
     * @default true
     */
    nestedWorktrees?: boolean;
}

/* eslint-disable no-irregular-whitespace */
/**
 * In the below JSDoc comment, we helpfully specify an example configuration for the end-user to
 * reference. And this example will get captured by the automatic documentation generator.
 *
 * However, specifying the glob pattern inside of a JSDoc is tricky, because the glob contains the
 * same symbol as the end-of-JSDoc symbol. To work around this, we insert a zero-width space in
 * between the "*" and the "/" symbols. The zero-width space is automatically removed by the schema generator.
 */
export interface ExtendableSettings extends Settings {
    /**
     * Overrides are used to apply settings for specific files in your project.
     *
     * For example:
     *
     * ```javascript
     * "overrides": [
     *   // Force `*.hrr` and `*.crr` files to be treated as `cpp` files:
     *   {
     *     "filename": "**​/{*.hrr,*.crr}",
     *     "languageId": "cpp"
     *   },
     *   // Force `*.txt` to use the Dutch dictionary (Dutch dictionary needs to be installed separately):
     *   {
     *     "language": "nl",
     *     "filename": "**​/dutch/**​/*.txt"
     *   }
     * ]
     * ```
     */
    overrides?: OverrideSettings[];
}

export interface SpellCheckerExtensionSettings {
    // * @deprecated true
    // * @deprecationMessage - Use {@link Settings.enabledFileTypes} instead.
    /**
     * Specify a list of file types to spell check. It is better to use {@link Settings.enabledFileTypes} to Enable / Disable checking files types.
     * @title Enabled Language Ids
     * @uniqueItems true
     */
    enabledLanguageIds?: LanguageIdSingle[];

    // * @deprecated true
    // * @deprecationMessage - Use {@link Settings.enabledFileTypes} instead.
    /**
     * Enable / Disable checking file types (languageIds).
     *
     * These are in addition to the file types specified by {@link Settings.enabledLanguageIds}.
     * To disable a language, prefix with `!` as in `!json`.
     *
     *
     * **Example: individual file types**
     *
     * ```
     * jsonc       // enable checking for jsonc
     * !json       // disable checking for json
     * kotlin      // enable checking for kotlin
     * ```
     *
     * **Example: enable all file types**
     *
     * ```
     * *           // enable checking for all file types
     * !json       // except for json
     * ```
     * @title Enable File Types
     * @scope resource
     * @uniqueItems true
     */
    enableFiletypes?: LanguageIdSingle[];

    /**
     * Enable / Disable checking file types (languageIds).
     *
     * This setting replaces: {@link Settings.enabledLanguageIds} and {@link Settings.enableFiletypes}.
     *
     * A Value of:
     * - `true` - enable checking for the file type
     * - `false` - disable checking for the file type
     *
     * A file type of `*` is a wildcard that enables all file types.
     *
     * **Example: enable all file types**
     *
     * | File Type | Enabled | Comment |
     * | --------- | ------- | ------- |
     * | `*`       | `true`  | Enable all file types. |
     * | `json`    | `false` | Disable checking for json files. |
     *
     * @title Enabled File Types to Check
     * @since 8.8.1
     */
    enabledFileTypes?: Record<string, boolean>;
}

export interface Settings extends ReportingConfiguration, BaseSetting, PnPSettings, SpellCheckerExtensionSettings {
    /**
     * Current active spelling language. This specifies the language locale to use in choosing the
     * general dictionary.
     *
     * For example:
     *
     * - "en-GB" for British English.
     * - "en,nl" to enable both English and Dutch.
     *
     * @default "en"
     */
    language?: LocaleId;

    /**
     * Additional settings for individual languages.
     *
     * See [Language Settings](https://cspell.org/configuration/language-settings/) for more details.
     *
     */
    languageSettings?: LanguageSetting[];

    /** Forces the spell checker to assume a given language id. Used mainly as an Override. */
    languageId?: MatchingFileType;

    /**
     * By default, the bundled dictionary configurations are loaded. Explicitly setting this to `false`
     * will prevent ALL default configuration from being loaded.
     *
     * @default true
     */
    loadDefaultConfiguration?: boolean;

    /**
     * The Maximum size of a file to spell check. This is used to prevent spell checking very large files.
     *
     * The value can be number or a string formatted `<number>[units]`, number with optional units.
     *
     * Supported units:
     *
     * - K, KB - value * 1024
     * - M, MB - value * 2^20
     * - G, GB - value * 2^30
     *
     * Special values:
     * - `0` - has the effect of removing the limit.
     *
     * Examples:
     * - `1000000` - 1 million bytes
     * - `1000K` or `1000KB` - 1 thousand kilobytes
     * - `0.5M` or `0.5MB` - 0.5 megabytes
     *
     * default: no limit
     * @since 9.4.0
     */
    maxFileSize?: number | string | undefined;
}

/**
 * Plug N Play settings to support package systems like Yarn 2.
 */
export interface PnPSettings {
    /**
     * Packages managers like Yarn 2 use a `.pnp.cjs` file to assist in loading
     * packages stored in the repository.
     *
     * When true, the spell checker will search up the directory structure for the existence
     * of a PnP file and load it.
     *
     * @default false
     */
    usePnP?: boolean;

    /**
     * The PnP files to search for. Note: `.mjs` files are not currently supported.
     *
     * @default [".pnp.js", ".pnp.cjs"]
     */
    pnpFiles?: string[];
}

/**
 * The Strategy to use to detect if a file has changed.
 * - `content` - uses a hash of the file content to check file changes (slower - more accurate).
 * - `metadata` - uses the file system timestamp and size to detect changes (fastest, may not work in CI).
 * @default 'content'
 */
export type CacheStrategy = 'content' | 'metadata';

export type CacheFormat = 'legacy' | 'universal';

export interface CacheSettings {
    /**
     * Store the results of processed files in order to only operate on the changed ones.
     * @default false
     */
    useCache?: boolean;

    // cspell:word cspellcache
    /**
     * Path to the cache location. Can be a file or a directory.
     * If none specified `.cspellcache` will be used.
     * Relative paths are relative to the config file in which it
     * is defined.
     *
     * A prefix of `${cwd}` is replaced with the current working directory.
     */
    cacheLocation?: FSPathResolvable;

    /**
     * Strategy to use for detecting changed files, default: content
     * @default 'content'
     */
    cacheStrategy?: CacheStrategy;

    /**
     * Format of the cache file.
     * - `legacy` - use absolute paths in the cache file
     * - `universal` - use a sharable format.
     * @default 'universal'
     */
    cacheFormat?: CacheFormat | undefined;
}

/**
 * These are settings only used by the command line application.
 */
export interface CommandLineSettings {
    /**
     * Define cache settings.
     */
    cache?: CacheSettings;
    /**
     * Exit with non-zero code as soon as an issue/error is encountered (useful for CI or git hooks)
     * @default false
     */
    failFast?: boolean;
}

/**
 * To prevent the unwanted execution of untrusted code, WorkspaceTrustSettings
 * are use to set the trust levels.
 *
 * Trust setting have an impact on both `cspell.config.js` files and on `.pnp.js` files.
 * In an untrusted location, these files will NOT be used.
 *
 * This will also prevent any associated plugins from being loaded.
 */
export interface WorkspaceTrustSettings {
    /**
     * Glob patterns of locations that contain ALWAYS trusted files.
     */
    trustedFiles?: Glob[];

    /**
     * Glob patterns of locations that contain NEVER trusted files.
     */
    untrustedFiles?: Glob[];

    /**
     * Sets the default trust level.
     * @default "trusted"
     */
    trustLevel?: TrustLevel;
}

/**
 * VS Code Spell Checker Settings.
 * To be Removed.
 * @deprecated true
 */
export interface LegacySettings {
    /**
     * Show status.
     * @deprecated true
     */
    showStatus?: boolean;

    /**
     * Delay in ms after a document has changed before checking it for spelling errors.
     * @deprecated true
     */
    spellCheckDelayMs?: number;
    /************************/
}

export interface OverrideSettings extends Settings, OverrideFilterFields {
    /** Sets the programming language id to match file type. */
    languageId?: MatchingFileType;

    /** Sets the locale. */
    language?: LocaleId;
}

export interface OverrideFilterFields {
    /** Glob pattern or patterns to match against. */
    filename: Glob | Glob[];
}

export interface BaseSetting
    extends InlineDictionary, ExperimentalBaseSettings, UnknownWordsConfiguration, WordSegmentationSettings {
    /** Optional identifier. */
    id?: string;

    /** Optional name of configuration. */
    name?: string;

    /** Optional description of configuration. */
    description?: string;

    /**
     * Is the spell checker enabled.
     * @default true
     */
    enabled?: boolean;

    /**
     * True to enable compound word checking.
     *
     * @default false
     */
    allowCompoundWords?: boolean;

    /**
     * Determines if words must match case and accent rules.
     *
     * See [Case Sensitivity](https://cspell.org/docs/case-sensitive/) for more details.
     *
     * - `false` - Case is ignored and accents can be missing on the entire word.
     *   Incorrect accents or partially missing accents will be marked as incorrect.
     * - `true` - Case and accents are enforced.
     *
     * @default false
     */
    caseSensitive?: boolean;

    /**
     * Define additional available dictionaries.
     *
     * For example, you can use the following to add a custom dictionary:
     *
     * ```json
     * "dictionaryDefinitions": [
     *   { "name": "custom-words", "path": "./custom-words.txt"}
     * ],
     * "dictionaries": ["custom-words"]
     * ```
     */
    dictionaryDefinitions?: DictionaryDefinition[];

    /**
     * Optional list of dictionaries to use. Each entry should match the name of the dictionary.
     *
     * To remove a dictionary from the list, add `!` before the name.
     *
     * For example, `!typescript` will turn off the dictionary with the name `typescript`.
     *
     * See the [Dictionaries](https://cspell.org/docs/dictionaries/)
     * and [Custom Dictionaries](https://cspell.org/docs/dictionaries/custom-dictionaries/) for more details.
     */
    dictionaries?: DictionaryReference[];

    /**
     * Optional list of dictionaries that will not be used for suggestions.
     * Words in these dictionaries are considered correct, but will not be
     * used when making spell correction suggestions.
     *
     * Note: if a word is suggested by another dictionary, but found in
     * one of these dictionaries, it will be removed from the set of
     * possible suggestions.
     */
    noSuggestDictionaries?: DictionaryReference[];

    /**
     * List of regular expression patterns or pattern names to exclude from spell checking.
     *
     * Example: `["href"]` - to exclude html href pattern.
     *
     * Regular expressions use JavaScript regular expression syntax.
     *
     * Example: to ignore ALL-CAPS words
     *
     * JSON
     * ```json
     * "ignoreRegExpList": ["/\\b[A-Z]+\\b/g"]
     * ```
     *
     * YAML
     * ```yaml
     * ignoreRegExpList:
     *   - >-
     *    /\b[A-Z]+\b/g
     * ```
     *
     * By default, several patterns are excluded. See
     * [Configuration](https://cspell.org/configuration/patterns) for more details.
     *
     * While you can create your own patterns, you can also leverage several patterns that are
     * [built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).
     */
    ignoreRegExpList?: RegExpPatternList;

    /**
     * List of regular expression patterns or defined pattern names to match for spell checking.
     *
     * If this property is defined, only text matching the included patterns will be checked.
     *
     * While you can create your own patterns, you can also leverage several patterns that are
     * [built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).
     */
    includeRegExpList?: RegExpPatternList;

    /**
     * Defines a list of patterns that can be used with the {@link ignoreRegExpList} and
     * {@link includeRegExpList} options.
     *
     * For example:
     *
     * ```javascript
     * "ignoreRegExpList": ["comments"],
     * "patterns": [
     *   {
     *     "name": "comment-single-line",
     *     "pattern": "/#.*​/g"
     *   },
     *   {
     *     "name": "comment-multi-line",
     *     "pattern": "/(?:\\/\\*[\\s\\S]*?\\*\\/)/g"
     *   },
     *   // You can also combine multiple named patterns into one single named pattern
     *   {
     *     "name": "comments",
     *     "pattern": ["comment-single-line", "comment-multi-line"]
     *   }
     * ]
     * ```
     */
    patterns?: RegExpPatternDefinition[];

    /**
     * The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking.
     * @since 9.7.0
     */
    substitutionDefinitions?: SubstitutionDefinitions;

    /**
     * The set of substitutions to apply to a document before spell checking.
     * @since 9.7.0
     */
    substitutions?: Substitutions;
}

export interface LanguageSetting extends LanguageSettingFilterFields, BaseSetting {}

export interface LanguageSettingFilterFields
    extends LanguageSettingFilterFieldsPreferred, LanguageSettingFilterFieldsDeprecated {}

export interface LanguageSettingFilterFieldsPreferred {
    /** The language id.  Ex: `typescript`, `html`, or `php`.  `*` -- will match all languages. */
    languageId: MatchingFileType;
    /** The locale filter, matches against the language. This can be a comma separated list. `*` will match all locales. */
    locale?: LocaleId | LocaleId[];
}

export interface LanguageSettingFilterFieldsDeprecated {
    /** The language id.  Ex: `typescript`, `html`, or `php`.  `*` -- will match all languages. */
    languageId: MatchingFileType;
    /**
     * Deprecated - The locale filter, matches against the language. This can be a comma separated list. `*` will match all locales.
     * @deprecated true
     * @deprecationMessage Use `locale` instead.
     */
    local?: LocaleId | LocaleId[];
}

/** @hidden */
type InternalRegExp = RegExp;

export type Pattern = string | InternalRegExp;

export type PredefinedPatterns =
    | 'Base64'
    | 'Base64MultiLine'
    | 'Base64SingleLine'
    | 'CStyleComment'
    | 'CStyleHexValue'
    | 'CSSHexValue'
    | 'CommitHash'
    | 'CommitHashLink'
    | 'Email'
    | 'EscapeCharacters'
    | 'HexValues'
    | 'href'
    | 'PhpHereDoc'
    | 'PublicKey'
    | 'RsaCert'
    | 'SshRsa'
    | 'SHA'
    | 'HashStrings'
    | 'SpellCheckerDisable'
    | 'SpellCheckerDisableBlock'
    | 'SpellCheckerDisableLine'
    | 'SpellCheckerDisableNext'
    | 'SpellCheckerIgnoreInDocSetting'
    | 'string'
    | 'UnicodeRef'
    | 'Urls'
    | 'UUID'
    | 'Everything';

/** This matches the name in a pattern definition. */
export type PatternId = string;

/** A PatternRef is a Pattern or PatternId. */
export type PatternRef = Pattern | PatternId | PredefinedPatterns;

/** A list of pattern names or regular expressions. */
export type RegExpPatternList = PatternRef[];

/** This is a written language locale like: `en`, `en-GB`, `fr`, `es`, `de` or `en,fr` for both English and French */
export type LocaleId = string;

/**
 * Configuration File Version.
 */
export type VersionLatest = '0.2';

/**
 * Legacy Configuration File Versions.
 * @deprecated true
 * @deprecationMessage Use `0.2` instead.
 */
export type VersionLegacy = '0.1';

export type Version = VersionLatest | VersionLegacy;

/**
 * @deprecated true
 * @deprecationMessage Use `LocaleId` instead.
 */
export type LocalId = LocaleId;

/** These are glob expressions. */
export type Glob = SimpleGlob | GlobDef;

/** Simple Glob string, the root will be globRoot. */
export type SimpleGlob = string;

/**
 * Used to define fully qualified glob patterns.
 * It is currently hidden to make the json-schema a bit easier to use
 * when crafting cspell.json files by hand.
 * @hidden
 */
export interface GlobDef {
    /** Glob pattern to match. */
    glob: string;

    /** Optional root to use when matching the glob. Defaults to current working dir. */
    root?: string;

    /**
     * Optional source of the glob, used when merging settings to determine the origin.
     * @hidden
     */
    source?: string;
}

/**
 * A file type:
 * - `*` - will match ALL file types.
 * - `typescript`, `cpp`, `json`, etc.
 * @pattern ^(!?[-\w_\s]+)|(\*)$
 */
export type LanguageIdSingle = string;

/**
 * A single string with a comma separated list of file types:
 * - `typescript,cpp`
 * - `json,jsonc,yaml`
 * - etc.
 * @pattern ^([-\w_\s]+)(,[-\w_\s]+)*$
 */
export type LanguageIdMultiple = string;

/**
 * A Negative File Type used to exclude files of that type.
 * - `!typescript` - will exclude typescript files.
 * - `!cpp,!json` - will exclude cpp and json files.
 * - `!typescript,javascript` - will exclude typescript files and include javascript files.
 * @pattern ^(![-\w_\s]+)(,!?[-\w_\s]+)*$
 */
export type LanguageIdMultipleNeg = string;

export type LanguageId = LanguageIdSingle | LanguageIdMultiple | LanguageIdMultipleNeg;

export type MatchingFileType = LanguageId | LanguageId[];

/**
 * A File System Path. Relative paths are relative to the configuration file.
 */
export type FsPath = string;

/**
 * A File System Path.
 *
 * Special Properties:
 * - `${cwd}` prefix - will be replaced with the current working directory.
 * - Relative paths are relative to the configuration file.
 */
export type FSPathResolvable = FsPath;

/** Trust Security Level. */
export type TrustLevel = 'trusted' | 'untrusted';

export interface RegExpPatternDefinition {
    /**
     * Pattern name, used as an identifier in ignoreRegExpList and includeRegExpList.
     * It is possible to redefine one of the predefined patterns to override its value.
     */
    name: PatternId;
    /**
     * RegExp pattern or array of RegExp patterns.
     */
    pattern: Pattern | Pattern[];
    /**
     * Description of the pattern.
     */
    description?: string | undefined;
}

export type CSpellUserSettingsWithComments = CSpellUserSettings;

// Remove BaseSource from the Source list when the code is ready.
export type Source = FileSource | MergeSource | InMemorySource | BaseSource;

export interface FileSource extends BaseSource {
    /** Name of source. */
    name: string;
    /** Filename if this came from a file. */
    filename: string;
    /** The two settings that were merged to. */
    sources?: undefined;
    /** The configuration read. */
    fileSource: CSpellSettings;
}

export interface MergeSource extends BaseSource {
    /** Name of source. */
    name: string;
    /** Filename if this came from a file. */
    filename?: undefined;
    /** The two settings that were merged to. */
    sources: [CSpellSettings] | [CSpellSettings, CSpellSettings];
    /** The configuration read. */
    fileSource?: undefined;
}

export interface InMemorySource extends BaseSource {
    /** Name of source. */
    name: string;
    /** Filename if this came from a file. */
    filename?: undefined;
    /** The two settings that were merged to. */
    sources?: undefined;
    /** The configuration read. */
    fileSource?: undefined;
}

interface BaseSource {
    /** Name of source. */
    name: string;
    /** Filename if this came from a file. */
    filename?: string | undefined;
    /** The two settings that were merged to. */
    sources?: [CSpellSettings] | [CSpellSettings, CSpellSettings] | undefined;
    /** The configuration read. */
    fileSource?: CSpellSettings | undefined;
}

/**
 * The module or path to the the reporter to load.
 */
export type ReporterModuleName = string;

/**
 * Options to send to the reporter. These are defined by the reporter.
 */
export type ReporterOptions = Serializable;

/**
 * Declare a reporter to use.
 *
 * `default` - is a special name for the default cli reporter.
 *
 * Examples:
 * - `"default"` - to use the default reporter
 * - `"@cspell/cspell-json-reporter"` - use the cspell JSON reporter.
 * - `["@cspell/cspell-json-reporter", { "outFile": "out.json" }]`
 */
export type ReporterSettings =
    ReporterModuleName | [name: ReporterModuleName] | [name: ReporterModuleName, options: ReporterOptions];

/**
 * Experimental Configuration / Options
 *
 * This Configuration is subject to change without warning.
 * @experimental
 * @hidden
 */
export interface ExperimentalFileSettings extends CSpellSettingsPlugins, CSpellSettingsValidation {}

/**
 * Extends CSpellSettings with {@link ExperimentalFileSettings}
 * @experimental
 * @hidden
 */
export interface AdvancedCSpellSettings extends CSpellSettings, ExperimentalFileSettings {}

/**
 * Experimental Configuration / Options
 *
 * This Configuration is subject to change without warning.
 * @experimental
 * @hidden
 */
export interface ExperimentalBaseSettings {
    /**
     * Parser to use for the file content
     * @experimental
     * @since 6.2.0
     */
    parser?: ParserName;
}

/**
 * Semantic Version Predicate
 *
 * Examples:
 * - `>=8`
 */
export type SemVersionPredicate = string;

/**
 * Engine version predicates.
 *
 * This allows dictionaries and other components to specify the versions of engines (like cspell) they are compatible with.
 *
 * @since 9.6.3
 */
export interface CompatibleEngineVersions {
    /**
     * CSpell version predicate.
     * @since 9.6.3
     */
    cspell?: SemVersionPredicate | undefined;

    /**
     * The VSCode Spell Checker version predicate.
     * @since 9.6.3
     */
    'code-spell-checker'?: SemVersionPredicate | undefined;

    /**
     * Other engine version predicates.
     */
    [engine: string]: SemVersionPredicate | undefined;
}
