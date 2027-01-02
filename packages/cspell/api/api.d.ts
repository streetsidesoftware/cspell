// This file is generated from the files in src/, by tsdown.config.ts
import { CSpellReporter, CSpellSettings, CacheFormat, CacheStrategy, ReporterConfiguration, RunResult } from "@cspell/cspell-types";
import { CheckTextInfo, FeatureFlags, IncludeExcludeFlag, SuggestionsForWordResult, TraceResult, TraceWordResult } from "cspell-lib";
export * from "@cspell/cspell-types";
interface BaseConfigOptions {
  /**
   * The path to the configuration file to create / update.
   * If not provided, the configuration file in the current directory is updated.
   * If there is none, a default file name will be used based on the format.
   */
  config?: string;
  /**
   * The list of configuration files or dictionary packages to import.
   * This can be a list of file paths, package names, or URLs.
   */
  import?: string[];
  /**
   * The locale to use when spell checking (e.g., en, en-US, de).
   */
  locale?: string;
  /**
   * Whether to add comments to the configuration file.
   * - `true` - comments will be added to the configuration file.
   * - `false` - no comments will be added.
   * - `undefined` - the default behavior will be used based on the format.
   */
  comments?: boolean;
  /**
   * Whether to remove all comments from the configuration file.
   * - `true` - all comments will be removed.
   * - `false` | `undefined` - no comments will be removed.
   * @implies `comments: false`
   */
  removeComments?: boolean;
  /**
   * Whether to add the schema reference to the configuration file.
   * - `true` - the schema reference will be added / updated.
   * - `false` - no schema reference will be added.
   * - `undefined` - the schema reference will be added only if the configuration has no settings yet.
   */
  schema?: boolean;
  /**
   * The list of dictionaries to enable in the configuration file.
   * These are added to an existing configuration file or a new one.
   * Existing dictionaries will not be removed.
   */
  dictionary?: string[];
  /**
   * Whether to write the configuration to stdout instead of a file.
   */
  stdout?: boolean;
}
interface InitOptions extends BaseConfigOptions {
  /**
   * The path where the configuration file will be written, it can be a file path or a URL.
   * If not provided, the configuration file in the current directory is updated.
   * If there is none, a default file name will be used based on the format.
   * The default will be `cspell.config.yaml` or `cspell.json` based on the format.
   * @conflicts `config` - If `config` is provided, it will be used instead of `output`.
   */
  output?: string;
  /**
   * The format of the configuration file.
   * @conflicts `config` - If `config` is provided, the format will be inferred from the file extension.
   */
  format?: "yaml" | "yml" | "json" | "jsonc";
}
interface LinterOptions extends BaseOptions, CacheOptions, ReporterConfiguration {
  /**
   * Display verbose information
   */
  verbose?: boolean;
  /**
   * Level of verbosity (higher number = more verbose).
   */
  verboseLevel?: number;
  /**
   * Show extensive output.
   */
  debug?: boolean;
  /**
   * a globs to exclude files from being checked.
   */
  exclude?: string[] | string;
  /**
   * Only report the words, no line numbers or file names.
   */
  wordsOnly?: boolean;
  /**
   * unique errors per file only.
   */
  unique?: boolean;
  /**
   * The folder that globs and files are relative to.
   *
   * When not set, the `CSPELL_ROOT` environment variable is used, and then the current directory.
   */
  root?: string;
  /**
   * Makes the globs in a config file with no `version` and no `globRoot` relative to the `--root` folder,
   * when `--root` or `CSPELL_ROOT` is specified.
   *
   * Disable it to make those globs relative to the config file. To keep the `--root` folder for one config file, set
   * `"globRoot": "${root}"` in it.
   *
   * The default changes to disabled in v11, and the option is removed in v12.
   *
   * @default true
   */
  legacyGlobBehavior?: boolean | undefined;
  /**
   * Replaces `${env:NAME}` in a config file with the value of the environment variable.
   *
   * When disabled, a config file that needs a variable replaced is rejected.
   *
   * @default true
   */
  envSubstitution?: boolean | undefined;
  /**
   * Determine if files / directories starting with `.` should be part
   * of the glob search.
   * @default false
   */
  dot?: boolean;
  /**
   * Show part of a line where an issue is found.
   * - if true, it will show the default number of characters on either side.
   * - if a number, the number of characters to show on either side of the issue.
   */
  showContext?: boolean | number;
  /**
   * Show suggestions for spelling errors.
   */
  showSuggestions?: boolean;
  /**
   * Enable filtering out files matching globs found in `.gitignore` files.
   */
  gitignore?: boolean;
  /**
   * Stop searching for `.gitignore` files when a root is reached.
   */
  gitignoreRoot?: string | string[];
  /**
   * List of files that contains the paths to files to be spell checked.
   * The files in the lists will be filtered against the glob patterns.
   * - an entry of `stdin` means to read the file list from **`stdin`**
   * The resulting files are filtered against the `files` globs found in the configuration.
   */
  fileList?: string[] | undefined;
  /**
   * List of file paths to spell check. These can be relative or absolute
   * paths, but not Globs. Relative paths are relative to {@link LinterOptions.root}.
   * The files are combined with the file paths read from {@link LinterOptions.fileList}.
   * These files are filtered against the `files` globs found in the configuration.
   */
  files?: string[] | undefined;
  /**
   * Alias of {@link LinterOptions.files}.
   */
  file?: string[] | undefined;
  /**
   * Use the `files` configuration to filter the files found.
   */
  filterFiles?: boolean | undefined;
  /**
   * Files must be found and processed otherwise it is considered an error.
   */
  mustFindFiles?: boolean;
  /**
   * Allow checking `--file` and `--file-list` documents referenced by symbolic links.
   * By default, a file that is a symbolic link, or is in a linked directory, is skipped.
   * Glob searches are controlled by {@link LinterOptions.globSymlinks}.
   *
   * When not set, the `CSPELL_FOLLOW_SYMLINKS` environment variable is used.
   * @default false
   */
  followSymlinks?: boolean | undefined;
  /**
   * Follow symbolic links when matching globs.
   * By default, glob searches skip files that are symbolic links and don't search linked directories.
   *
   * When not set, the `CSPELL_GLOB_SYMLINKS` environment variable is used.
   * @default false
   */
  globSymlinks?: boolean | undefined;
  /**
   * List of dictionary names to use.
   */
  dictionary?: string[] | undefined;
  /**
   * List of dictionary names to disable.
   */
  disableDictionary?: string[] | undefined;
  /**
   * Stop processing and exit if an issue or error is found.
   */
  failFast?: boolean;
  /**
   * Keep going even if an error is found.
   */
  continueOnError?: boolean;
  /**
   * Optional list of reporters to use, overriding any specified in the
   * configuration.
   */
  reporter?: string[];
  /**
   * Load and parse documents, but do not spell check.
   */
  skipValidation?: boolean;
  /**
   * Specify the maximum file size to be checked.
   * The value can include a units suffix: `KB`, `MB`, `B`, `GB`.
   * The numeric value can include a decimal.
   * Example: 1.5MB
   */
  maxFileSize?: string | undefined;
}
interface CacheOptions {
  /**
   * Store the info about processed files in order to only operate on the changed ones.
   */
  cache?: boolean;
  /**
   * Path to the cache location. Can be a file or a directory.
   * If none specified .cspellcache will be used.
   * The file will be created in the directory where the cspell command is executed.
   */
  cacheLocation?: string;
  /**
   * Strategy to use for detecting changed files.
   * @default 'content'
   */
  cacheStrategy?: CacheStrategy;
  /**
   * Resets the cache
   */
  cacheReset?: boolean;
  /**
   * Format of the cache file.
   * - `legacy` - use absolute paths in the cache file
   * - `universal` - use a sharable format.
   * @default 'universal'
   */
  cacheFormat?: CacheFormat;
}
interface TraceOptions extends BaseOptions {
  /**
   * Use stdin for the input.
   */
  stdin?: boolean;
  /**
   * Enable the `allowCompoundWords` option.
   */
  allowCompoundWords?: boolean;
  /**
   * Ignore case and accents when searching for words.
   */
  ignoreCase?: boolean;
  /**
   * Show all dictionaries, not just the ones that contain the words or are enabled.
   */
  all?: boolean;
  /**
   * Show only dictionaries that contain the words.
   * If `all` is set, this option is ignored.
   */
  onlyFound?: boolean;
  /**
   * Names of dictionaries to use.
   */
  dictionary?: string[] | undefined;
  /**
   * Configure how to display the dictionary path.
   */
  dictionaryPath?: "hide" | "long" | "short" | "full";
}
interface SuggestionOptions extends BaseOptions {
  /**
   * Strict case and accent checking
   * @default true
   */
  strict?: boolean;
  /**
   * List of dictionaries to use. If specified, only that list of dictionaries will be used.
   */
  dictionaries?: string[] | undefined;
  /**
   * The number of suggestions to make.
   * @default 8
   */
  numSuggestions?: number;
  /**
   * Max number of changes / edits to the word to get to a suggestion matching suggestion.
   * @default 4
   */
  numChanges?: number;
  /**
   * If multiple suggestions have the same edit / change "cost", then included them even if
   * it causes more than `numSuggestions` to be returned.
   * @default true
   */
  includeTies?: boolean;
  /**
   * Use stdin for the input
   */
  useStdin?: boolean | undefined;
  /**
   * Use REPL interface for making suggestions.
   */
  repl?: boolean;
}
interface DictionariesOptions {
  /**
   * The configuration file to use, or a list of them.
   * A list merges in the order specified: later files override earlier ones.
   */
  config?: string | CSpellConfigFile | (string | CSpellConfigFile)[];
  /**
   * How much to trust configuration files that are code, such as `cspell.config.mjs`.
   *
   * - `full` - use all of them.
   * - `low` - use the ones that are specified, such as by `config`, and what they import. Skip the others.
   * - `zero` - skip the ones found by searching. Specifying one with `config` is an error.
   *
   * Below `full`:
   *
   * - A configuration file that uses `${env:NAME}` is an error.
   * - Yarn Plug'n'Play can't be used. It's an error when Plug'n'Play is active.
   *
   * The environment variable `CSPELL_TRUST_LEVEL` sets the highest level.
   *
   * @default "full"
   */
  trustLevel?: ConfigTrustLevel | undefined;
  /**
   * Load the default configuration
   * @default true
   */
  defaultConfiguration?: boolean;
  /**
   * Use color in the output.
   * `true` to force color, `false` to turn off color.
   * `undefined` to use color if the output is a TTY.
   */
  color?: boolean | undefined;
  /**
   * Show enabled:
   * - `true` to show only enabled dictionaries.
   * - `false` to show only disabled dictionaries.
   * - `undefined` to show all dictionaries.
   */
  enabled?: boolean | undefined;
  /**
   * The locale to use when listing dictionaries.
   */
  locale?: string;
  /**
   * The file type to use when listing dictionaries.
   */
  fileType?: string;
  /**
   * show the language locales supported by the dictionary.
   */
  showLocales?: boolean;
  /**
   * show the file types supported by the dictionary.
   */
  showFileTypes?: boolean;
  /**
   * Dhow the location of the dictionary.
   */
  showLocation?: boolean;
  pathFormat?: "hide" | "short" | "long" | "full";
}
interface LegacyOptions {
  local?: string;
}
interface BaseOptions {
  /**
   * The configuration file to use, or a list of them.
   * A list merges in the order specified: later files override earlier ones.
   */
  config?: string | CSpellConfigFile | (string | CSpellConfigFile)[];
  /**
   * How much to trust configuration files that are code, such as `cspell.config.mjs`.
   *
   * - `full` - use all of them.
   * - `low` - use the ones that are specified, such as by `config`, and what they import. Skip the others.
   * - `zero` - skip the ones found by searching. Specifying one with `config` is an error.
   *
   * For `lint`, it also applies to the reporters that configuration files list:
   *
   * - `full` - use all of them.
   * - `low` - use the ones from a specified configuration file.
   * - `zero` - skip all of them.
   *
   * Reporters specified with the `reporter` option are used at every level.
   *
   * Below `full`:
   *
   * - A configuration file that uses `${env:NAME}` is an error.
   * - Yarn Plug'n'Play can't be used. It's an error when Plug'n'Play is active.
   *
   * The environment variable `CSPELL_TRUST_LEVEL` sets the highest level.
   *
   * @default "full"
   */
  trustLevel?: ConfigTrustLevel | undefined;
  /**
   * Programming Language ID.
   */
  languageId?: string;
  /**
   * Locale to use.
   */
  locale?: string;
  /**
   * Load the default configuration
   * @default true
   */
  defaultConfiguration?: boolean;
  /**
   * Check In-Document CSpell directives for correctness.
   */
  validateDirectives?: boolean;
  /**
   * Return an exit code if there are issues found.
   * @default true
   */
  exitCode?: boolean;
  /**
   * Execution flags.
   * Used primarily for releasing experimental features.
   * Flags are of the form key:value
   */
  flag?: string[];
  /**
   * Use color in the output.
   * `true` to force color, `false` to turn off color.
   * `undefined` to use color if the output is a TTY.
   */
  color?: boolean | undefined;
}
interface LinterCliOptions extends LinterOptions {
  /**
   * Show legacy output
   */
  legacy?: boolean;
  /**
   * Show summary at the end
   */
  summary?: boolean;
  /**
   * Show issues
   */
  issues?: boolean;
  /**
   * Run in silent mode.
   * @default false
   */
  silent?: boolean;
  /**
   * Show progress
   */
  progress?: boolean;
  /**
   * issues are shown with a relative path to the root or `cwd`
   */
  relative?: boolean;
  /**
   * Files must be found or cli will exit with an error.
   */
  mustFindFiles?: boolean;
  /**
   * Generate a summary report of issues.
   */
  issuesSummaryReport?: boolean;
  /**
   * Generate a summary report of performance.
   */
  showPerfSummary?: boolean;
  /**
   * Set the template to use when reporting issues.
   *
   * The template is a string that can contain the following placeholders:
   * - `$filename` - the file name
   * - `$col` - the column number
   * - `$row` - the row number
   * - `$text` - the word that is misspelled
   * - `$message` - the issues message: "unknown word", "word is misspelled", etc.
   * - `$messageColored` - the issues message with color based upon the message type.
   * - `$uri` - the URI of the file
   * - `$suggestions` - suggestions for the misspelled word (if requested)
   * - `$quickFix` - possible quick fixes for the misspelled word.
   * - `$contextFull` - the full context of the misspelled word.
   * - `$contextLeft` - the context to the left of the misspelled word.
   * - `$contextRight` - the context to the right of the misspelled word.
   *
   * Color is supported using the following template pattern:
   * - `{<style[.style]> <text>}` - where `<style>` is a style name and `<text>` is the text to style.
   *
   * Styles
   * - `bold`, `italic`, `underline`, `strikethrough`, `dim`, `inverse`
   * - `black`, `red`, `green`, `yellow`, `blue`, `magenta`, `cyan`, `white`
   *
   * Example:
   * @example "{green $filename}:{yellow $row}:{yellow $col} $message {red $text} $quickFix {dim $suggestions}"
   * @since 8.12.0
   */
  issueTemplate?: string;
  /**
   * Prevents searching for local configuration files
   *
   * When `--no-config-search` is passed on the command line, this will be `true`.
   * If the flag is not passed, it defaults to `false`.
   */
  configSearch?: boolean;
  /**
   * Directory paths at which CSpell should stop searching for configuration files.
   *
   * These are set via one or more `--stop-config-search-at <dir>` CLI options.
   * If no flags are passed, this will be `undefined`.
   */
  stopConfigSearchAt?: string[];
  /**
   * Force the document to be checked even if it would normally be excluded.
   */
  forceCheck?: boolean;
  /**
   * Which issues to report. If not set, all issues are reported.
   */
  report?: ReportChoices | undefined;
}
/**
 * How much to trust configuration files that are code, and the reporters that configuration files list.
 *
 * - `full` - use all of them.
 * - `low` - use the specified configuration files, and the reporters they list.
 * - `zero` - use none of them.
 */
type ConfigTrustLevel = "full" | "low" | "zero";
type ReportChoices = "all" | "simple" | "typos" | "flagged";
interface CSpellConfigFile {
  url: URL;
  settings: CSpellSettings;
}
interface ListDictionariesResult {
  /**
   * The name of the dictionary.
   */
  name: string;
  /**
   * The description of the dictionary.
   */
  description?: string | undefined;
  /**
   * The path to the dictionary file.
   */
  path?: string | undefined;
  /**
   * How to show the location of the dictionary file:
   * - a URL, without its user name, password, query or fragment;
   * - text to show as it is, such as a path that can't be used.
   */
  displayPath?: URL | string | undefined;
  /**
   * True if the dictionary is enabled.
   */
  enabled: boolean;
  /**
   * True if the dictionary is blocked.
   */
  blocked: boolean;
  /**
   * The inline dictionaries supported by the dictionary.
   */
  inline?: string[] | undefined;
  /**
   * the languages locales supported by the dictionary.
   */
  locales?: string[] | undefined;
  /**
   * The file types supported by the dictionary.
   */
  fileTypes?: string[] | undefined;
}
export declare function listDictionaries(options: DictionariesOptions): Promise<ListDictionariesResult[]>;
interface TimedSuggestionsForWordResult extends SuggestionsForWordResult {
  elapsedTimeMs?: number;
}
export declare function suggestions(words: string[], options: SuggestionOptions): AsyncIterable<TimedSuggestionsForWordResult>;
/**
 * The same shape as `NodeJS.ErrnoException`, declared here so the published types do not need `@types/node`.
 */
interface AppError extends Error {
  errno?: number | undefined;
  code?: string | undefined;
  path?: string | undefined;
  syscall?: string | undefined;
}
export declare function lint(fileGlobs: string[], options: LinterCliOptions, reporter?: CSpellReporter): Promise<RunResult>;
export declare function trace(words: string[], options: TraceOptions): AsyncIterableIterator<TraceWordResult>;
type CheckTextResult = CheckTextInfo;
export declare function checkText(filename: string, options: BaseOptions & LegacyOptions): Promise<CheckTextResult>;
export declare function createInit(options: InitOptions): Promise<void>;
export declare function parseApplicationFeatureFlags(flags: string[] | undefined): FeatureFlags;
type Log = (format?: any, ...params: any[]) => void;
/**
 * The parts of an output stream, such as `process.stdout`, that the console uses.
 */
interface IOStream {
  write(chunk: string): boolean;
  isTTY: boolean;
  rows: number;
  columns: number;
  hasColors?(count?: number): boolean;
  clearLine?(dir: -1 | 0 | 1, callback?: () => void): boolean;
  getColorDepth?(env?: object): number;
}
interface IConsole {
  readonly log: Log;
  readonly error: Log;
  readonly info: Log;
  readonly warn: Log;
  readonly stderrChannel: Channel;
  readonly stdoutChannel: Channel;
}
interface Channel {
  stream: IOStream;
  write: (msg: string) => void;
  writeLine: (msg: string) => void;
  clearLine: (dir: -1 | 0 | 1, callback?: () => void) => boolean;
  printLine: (format?: any, ...params: any[]) => void;
  getColorLevel: () => 0 | 1 | 2 | 3;
}
type ReporterConsole = IConsole;
interface CSpellReporterConfiguration extends Readonly<ReporterConfiguration>, Readonly<LinterCliOptions> {
  /**
   * The console to use for reporting.
   * @since 8.11.1
   */
  readonly console?: ReporterConsole;
}
interface CSpellReporterModule {
  getReporter: <T>(settings: T, config: CSpellReporterConfiguration) => CSpellReporter;
}
type FinalizedReporter = Required<CSpellReporter>;
interface ReporterOptions extends Pick<LinterCliOptions, "color" | "debug" | "issues" | "issuesSummaryReport" | "legacy" | "progress" | "relative" | "root" | "showContext" | "showPerfSummary" | "showSuggestions" | "silent" | "summary" | "verbose" | "verboseLevel" | "wordsOnly"> {
  fileGlobs: string[];
}
declare function getReporter(options: ReporterOptions, config?: CSpellReporterConfiguration): FinalizedReporter;
export { type AppError, type BaseOptions, type LinterCliOptions as CSpellApplicationOptions, type CSpellReporterConfiguration, type CSpellReporterModule, type CheckTextResult, type ConfigTrustLevel, IncludeExcludeFlag, type TraceOptions, type TraceResult, getReporter as getDefaultReporter };