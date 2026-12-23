import * as path from 'node:path';
import { formatWithOptions } from 'node:util';

import { enablePerformanceMeasurements, measurePerf } from '@cspell/cspell-performance-monitor';
import { isAsyncIterable, operators, opFilter, pipeAsync } from '@cspell/cspell-pipe';
import { pipe } from '@cspell/cspell-pipe/sync';
import type { CSpellSettings, Glob, RunResult } from '@cspell/cspell-types';
import { MessageTypes } from '@cspell/cspell-types';
import { toFileDirURL, toFileURL } from '@cspell/url';
import { unindent } from '@streetsidesoftware/unindent';
import chalk from 'chalk';
import { dictionaryCacheEnableLogging, dictionaryCacheGetLog } from 'cspell-dictionary';
import { findRepoRoot, GitIgnore } from 'cspell-gitignore';
import type { GlobMatchOptions, GlobPatternNormalized, GlobPatternWithRoot } from 'cspell-glob';
import { GlobMatcher } from 'cspell-glob';
import type { Logger } from 'cspell-lib';
import {
    calcIgnorePathGlobs,
    getDefaultConfigLoader,
    isBinaryFile as cspellIsBinaryFile,
    mergeSettings,
    setLogger,
} from 'cspell-lib';

import { console } from '../console.js';
import { getEnvironmentVariable, truthy } from '../environment.js';
import { getFeatureFlags } from '../featureFlags/index.js';
import type { CSpellReporterConfiguration } from '../models.js';
import type { ConfigTrustLevel, LinterOptions } from '../options.js';
import { npmPackage } from '../pkgInfo.js';
import type { FinalizedReporter } from '../reporters/index.js';
import { LintReporter } from '../reporters/index.js';
import type { ConfigInfo } from '../util/configFileHelper.js';
import { readConfig } from '../util/configFileHelper.js';
import { applicationAssert, CheckFailed, toApplicationError } from '../util/errors.js';
import { findFiles, isFile, isNotDir, readFileListFiles, relativeToCwd, resolveFilename } from '../util/fileHelper.js';
import type { GlobOptions } from '../util/glob.js';
import {
    buildGlobMatcher,
    extractGlobsFromMatcher,
    extractPatterns,
    normalizeFileOrGlobsToRoot,
    normalizeGlobsToRoot,
} from '../util/glob.js';
import type { SymlinkChecker } from '../util/symlinks.js';
import { createSymlinkChecker } from '../util/symlinks.js';
import { getTimeMeasurer } from '../util/timer.js';
import * as util from '../util/util.js';
import { wordWrapAnsiText } from '../util/wrap.js';
import { writeFileOrStream } from '../util/writeFile.js';
import { calcCacheSettings } from './cache/index.js';
import type { LintRequest } from './LintRequest.js';
import type { ProcessFileOptions } from './processFile.js';
import { reportConfigProblems } from './processFile.js';
import type { ProcessFilesOptions } from './processFiles.js';
import { processFiles, runResult } from './processFiles.js';
import type { FileToProcess } from './types.js';

const version = npmPackage.version;

const debugStats = false;

const { opFilterAsync } = operators;

export async function runLint(cfg: LintRequest): Promise<RunResult> {
    const reporter = new LintReporter(cfg.reporter, cfg.options);
    const configErrors = new Set<string>();
    const configWarnings = new Set<string>();
    const verboseLevel = calcVerboseLevel(cfg.options);
    const useColor = cfg.options.color ?? true;

    if (verboseLevel >= 1 && cfg.options.showPerfSummary) {
        enablePerformanceMeasurements();
    }

    const timer = getTimeMeasurer();

    const logDictRequests = truthy(getEnvironmentVariable('CSPELL_ENABLE_DICTIONARY_LOGGING'));
    if (logDictRequests) {
        dictionaryCacheEnableLogging(true);
    }

    const lintResult = await run();

    if (logDictRequests) {
        await writeDictionaryLog();
    }

    await reporter.result(lintResult);
    const elapsed = timer();
    if (getFeatureFlags().getFlag('timer') || verboseLevel >= 1 || cfg.options.showPerfSummary) {
        console.error(`Elapsed Time: ${elapsed.toFixed(2)}ms`);
    }
    return lintResult;

    async function run(): Promise<RunResult> {
        using _ = measurePerf('runLint');
        const trustLevel = cfg.options.trustLevel ?? 'full';
        // Each run sets the context, so a run without a root doesn't keep the root of an earlier run.
        getDefaultConfigLoader().setContext({
            root: cfg.options.root ? cfg.rootUrl : undefined,
            legacyGlobBehavior: cfg.options.legacyGlobBehavior,
            envSubstitution: trustLevel === 'full' ? cfg.options.envSubstitution : false,
        });

        const configInfo: ConfigInfo = await readConfig(cfg.configFile, cfg.root, cfg.stopConfigSearchAt, trustLevel);

        const processFileOptions = getProcessFileOptions(configInfo);

        configInfo.config = mergeSettings(configInfo.config, cfg.cspellSettingsFromCliOptions);
        const reporterConfig: CSpellReporterConfiguration = util.clean({
            maxNumberOfProblems: configInfo.config.maxNumberOfProblems,
            maxDuplicateProblems: configInfo.config.maxDuplicateProblems,
            minWordLength: configInfo.config.minWordLength,
            ...cfg.options,
            console,
        });

        const reporters = selectReporters(cfg.options.reporter, configInfo, trustLevel);
        reporter.config = reporterConfig;
        await reporter.loadReportersAndFinalize(reporters);
        setLogger(getLoggerFromReporter(reporter, useColor));

        const globInfo = await determineGlobs(configInfo, cfg);
        const { fileGlobs, excludeGlobs } = globInfo;
        const hasFileLists = !!cfg.fileLists.length;
        if (!fileGlobs.length && !hasFileLists && !cfg.files?.length) {
            // Nothing to do.
            return runResult();
        }
        header(fileGlobs, excludeGlobs.map(globPattern), configInfo);

        checkGlobs(fileGlobs, reporter);

        if (verboseLevel > 1) {
            const configFiles = configInfo.urls.map((url) => relativeToCwd(url)).join('\n    ') || 'None found';
            reporter.info(`Config Files Found:\n    ${configFiles}\n`, MessageTypes.Info);
        }

        const configErrorCount = reportConfigProblems(reporter, configInfo.config, processFileOptions);
        if (configErrorCount && cfg.options.exitCode !== false && !cfg.options.continueOnError) {
            return runResult({ errors: configErrorCount });
        }

        // Get Exclusions from the config files.
        const { root } = cfg;

        try {
            const cacheSettings = await calcCacheSettings(
                configInfo.config,
                { ...cfg.options, configUrls: configInfo.urls, stopConfigSearchAt: cfg.stopConfigSearchAt },
                root,
                version,
            );
            const symlinks = createSymlinkChecker(root);
            const filesToCheck = await determineFilesToCheck(configInfo, cfg, reporter, globInfo, symlinks);

            const processFilesOptions: ProcessFilesOptions = {
                chalk,
                configInfo,
                cfg,
                verboseLevel,
                useColor,
                configErrors,
                configWarnings,
                userSettings: configInfo.config,
                lintReporter: reporter,
                cacheSettings,
                symlinks,
                followSymlinks: filesToCheck.followSymlinks,
            };

            const result = await processFiles(filesToCheck.files, processFilesOptions);
            if (configErrorCount && cfg.options.exitCode !== false) {
                result.errors ||= configErrorCount;
            }
            const skippedFiles = Math.max(0, filesToCheck.numFiles - result.files);
            result.files += skippedFiles;
            result.skippedFiles = (result.skippedFiles || 0) + skippedFiles;
            debugStats && console.error('stats: %o', getDefaultConfigLoader().getStats());
            return result;
        } catch (e) {
            const err = toApplicationError(e);
            reporter.error('Linter', err);
            return runResult({ errors: 1 });
        }
    }

    function header(files: string[], cliExcludes: string[], configInfo: ConfigInfo): void {
        if (verboseLevel < 2) return;
        const formattedFiles = files.length > 100 ? [...files.slice(0, 100), '...'] : files;

        reporter.info(
            unindent`
                cspell;
                Date: ${new Date().toUTCString()}
                Options:
                    verbose:   ${yesNo(!!cfg.options.verbose)}
                    config:    ${configOption(configInfo)}
                    exclude:   ${wordWrapAnsiText(cliExcludes.join(', '), 60, '  ')}
                    files:     ${formattedFiles}
                    wordsOnly: ${yesNo(!!cfg.options.wordsOnly)}
                    unique:    ${yesNo(!!cfg.options.unique)}
                `,
            MessageTypes.Info,
        );
    }

    function configOption(configInfo: ConfigInfo): string {
        const configFiles = Array.isArray(cfg.configFile) ? cfg.configFile : [cfg.configFile];
        const [first] = configFiles;
        if (first === undefined) return 'default';
        if (configFiles.length === 1 && typeof first === 'string') return first;
        return configInfo.urls.map((url) => relativeToCwd(url)).join(', ');
    }

    function getProcessFileOptions(configInfo: ConfigInfo): ProcessFileOptions {
        const processFileOptionsGeneral: ProcessFileOptions = {
            chalk,
            configInfo,
            cfg,
            verboseLevel,
            useColor,
            configErrors,
            configWarnings,
            userSettings: configInfo.config,
        };
        return processFileOptionsGeneral;
    }
}

/**
 * The reporters that can load at the trust level. `undefined` for the default reporter.
 */
function selectReporters(
    given: LinterOptions['reporter'],
    configInfo: ConfigInfo,
    trustLevel: ConfigTrustLevel,
): CSpellSettings['reporters'] {
    if (trustLevel === 'zero') return undefined;
    if (trustLevel === 'low' && !configInfo.named) return given;
    return given ?? configInfo.config.reporters;
}

interface AppGlobInfo {
    /** globs from cli or config.files */
    allGlobs: Glob[];
    /** GitIgnore config to use. */
    gitIgnore: GitIgnore | undefined;
    /** file globs used to search for matching files. */
    fileGlobs: string[];
    /** globs to exclude files found. */
    excludeGlobs: Glob[];
    /** normalized cli exclude globs */
    normalizedExcludes: string[];
}

function checkGlobs(globs: string[], reporter: FinalizedReporter): void {
    globs
        .filter((g) => g.startsWith("'") || g.endsWith("'"))
        .map((glob) => chalk.yellow(glob))
        .forEach((glob) =>
            reporter.error(
                'Linter',
                new CheckFailed(
                    `Glob starting or ending with ' (single quote) is not likely to match any files: ${glob}.`,
                ),
            ),
        );
}

async function determineGlobs(configInfo: ConfigInfo, cfg: LintRequest): Promise<AppGlobInfo> {
    const useGitignore = cfg.options.gitignore ?? configInfo.config.useGitignore ?? false;
    const gitignoreRoots = cfg.options.gitignoreRoot ?? configInfo.config.gitignoreRoot;
    const gitIgnore = useGitignore ? await generateGitIgnore(gitignoreRoots, cfg.root) : undefined;

    const cliGlobs: string[] = cfg.fileGlobs;
    const allGlobs: Glob[] =
        (cliGlobs.length && cliGlobs) || (cfg.options.filterFiles !== false && configInfo.config.files) || [];
    const combinedGlobs = await normalizeFileOrGlobsToRoot(allGlobs, cfg.root);
    const cliExcludeGlobs = extractPatterns(cfg.excludes).map((p) => ({ ...p.glob, source: 'command line' }));
    const normalizedExcludes = normalizeGlobsToRoot(cliExcludeGlobs, cfg.root, true);
    const includeGlobs = combinedGlobs.filter((g) => !g.startsWith('!'));
    // Keep the patterns: as strings, globs tied to the root, such as `node_modules/`, would match above it.
    const excludeGlobs: Glob[] = [
        ...combinedGlobs.filter((g) => g.startsWith('!')).map((g) => g.slice(1)),
        ...cliExcludeGlobs,
    ];
    const fileGlobs: string[] = includeGlobs;

    const appGlobs = { allGlobs, gitIgnore, fileGlobs, excludeGlobs, normalizedExcludes };
    return appGlobs;
}

async function* filesToProcessAsync(filenames: AsyncIterable<string>): AsyncIterable<FileToProcess> {
    let sequence = 0;
    for await (const filename of filenames) {
        yield { filename, sequence: sequence++ };
    }
}

function filesToProcess(files: Iterable<string>): FileToProcess[] {
    const filenames = [...files];
    const sequenceSize = filenames.length;
    return filenames.map((filename, sequence) => ({ filename, sequence, sequenceSize }));
}

interface FilesToCheck {
    files: FileToProcess[] | AsyncIterable<FileToProcess>;
    /**
     * The total number of files considered for linting.
     * This number is ONLY valid after `files` has been consumed.
     */
    numFiles: number;
    /**
     * Read the files even if they are referenced by symbolic links.
     */
    followSymlinks: boolean;
}

async function determineFilesToCheck(
    configInfo: ConfigInfo,
    cfg: LintRequest,
    reporter: FinalizedReporter,
    globInfo: AppGlobInfo,
    symlinks: SymlinkChecker,
): Promise<FilesToCheck> {
    const result: FilesToCheck = {
        files: [],
        numFiles: 0,
        followSymlinks: false,
    };

    function countFiles<T>(fnKeep?: (file: T) => boolean) {
        if (!fnKeep)
            return () => {
                result.numFiles++;
                return true;
            };
        return (file: T) => {
            // console.warn('Counting file: %o', file);
            result.numFiles++;
            return fnKeep(file);
        };
    }

    async function _determineFilesToCheck(): Promise<FileToProcess[] | AsyncIterable<FileToProcess>> {
        return !cfg.fileLists?.length && !cfg.files?.length
            ? determineFilesToCheckFromGlobs()
            : determineFilesToCheckFromCliFiles();
    }

    async function determineFilesToCheckFromCliFiles(): Promise<FileToProcess[] | AsyncIterable<FileToProcess>> {
        const { fileLists } = cfg;
        const hasFileLists = !!fileLists.length;
        const followSymlinks = cfg.options.followSymlinks ?? truthy(getEnvironmentVariable('CSPELL_FOLLOW_SYMLINKS'));
        result.followSymlinks = followSymlinks;

        // Let files referenced by symbolic links through, so they are reported as skipped.
        const keepSymlinks = (fn: (file: string) => Promise<boolean>) =>
            followSymlinks ? fn : async (file: string) => (await symlinks.isReachedThroughSymlink(file)) || fn(file);

        if (!followSymlinks) {
            for (const fileList of fileLists) {
                if (fileList === 'stdin') continue;
                const reachedThroughSymlink = await symlinks.isReachedThroughSymlink(path.resolve(fileList));
                applicationAssert(
                    !reachedThroughSymlink,
                    `Error reading file list from: "${fileList}". It is referenced by a symbolic link, use --follow-symlinks to read it.`,
                );
            }
        }
        const { gitIgnore, allGlobs } = globInfo;
        const { root } = cfg;
        const globMatcher = await buildExcludeGlobMatcher();
        const enableGlobDot = cfg.enableGlobDot ?? configInfo.config.enableGlobDot;

        // `--force-check` wins over the `files` setting, but not over globs on the command line.
        const includeFilter =
            cfg.options.forceCheck && !cfg.fileGlobs.length
                ? () => true
                : createIncludeFileFilterFn(allGlobs, root, enableGlobDot);
        const includeFilterCountSkipped = countFiles(includeFilter);
        const rawCliFiles = cfg.files?.map((file) => resolveFilename(file, root)).filter(includeFilterCountSkipped);
        const cliFiles = cfg.options.mustFindFiles
            ? rawCliFiles
            : rawCliFiles && pipeAsync(rawCliFiles, opFilterAsync(keepSymlinks(isFile)));

        const foundFiles = hasFileLists
            ? concatAsyncIterables(
                  cliFiles,
                  await useFileLists(fileLists, includeFilterCountSkipped, keepSymlinks(isNotDir)),
              )
            : cliFiles || [];

        const opFilterExcludedFiles = opFilter(filterOutExcludedFilesFn(globMatcher));
        const filtered =
            !cfg.options.forceCheck && gitIgnore ? await gitIgnore.filterOutIgnored(foundFiles) : foundFiles;
        const files = isAsyncIterable(filtered)
            ? pipeAsync(filtered, opFilterExcludedFiles, filesToProcessAsync)
            : filesToProcess(pipe(filtered, opFilterExcludedFiles));

        return files;
    }

    async function determineFilesToCheckFromGlobs(): Promise<FileToProcess[] | AsyncIterable<FileToProcess>> {
        const { gitIgnore, fileGlobs, normalizedExcludes } = globInfo;
        const { root } = cfg;
        const globMatcher = await buildExcludeGlobMatcher();
        const ignoreGlobs = extractGlobsFromMatcher(globMatcher);
        // cspell:word nodir
        const globOptions: GlobOptions = {
            root,
            cwd: root,
            ignore: [...ignoreGlobs, ...normalizedExcludes],
            nodir: true,
        };
        const enableGlobDot = cfg.enableGlobDot ?? configInfo.config.enableGlobDot;
        if (enableGlobDot !== undefined) {
            globOptions.dot = enableGlobDot;
        }
        const globSymlinks = cfg.options.globSymlinks ?? truthy(getEnvironmentVariable('CSPELL_GLOB_SYMLINKS'));
        const verbose = calcVerboseLevel(cfg.options) > 0;
        globOptions.followSymlinks = globSymlinks;
        result.followSymlinks = globSymlinks;
        const brokenSymlinks: string[] = [];
        if (globSymlinks && verbose) globOptions.onBrokenSymlink = (filename) => brokenSymlinks.push(filename);

        const opFilterExcludedFiles = opFilter(filterOutExcludedFilesFn(globMatcher));
        const globsToSearch: string[] = [];
        for (const glob of fileGlobs) {
            if (!globSymlinks && (await symlinks.isGlobReachedThroughSymlink(glob))) {
                if (verbose) {
                    reporter.info(`Glob not searched: "${glob}" goes through a symbolic link.`, MessageTypes.Info);
                }
                continue;
            }
            globsToSearch.push(glob);
        }
        const foundFiles = await findFiles(globsToSearch, globOptions);
        if (brokenSymlinks.length) {
            const paths = brokenSymlinks.filter((filename) => !globMatcher.matchEx(filename).matched);
            for (const filename of gitIgnore ? await gitIgnore.filterOutIgnored(paths) : paths) {
                reporter.info(`Broken symbolic link skipped: "${path.relative(root, filename)}".`, MessageTypes.Info);
            }
        }
        const filtered = gitIgnore ? await gitIgnore.filterOutIgnored(foundFiles) : foundFiles;

        const files = isAsyncIterable(filtered)
            ? pipeAsync(filtered, opFilterExcludedFiles, filesToProcessAsync, opFilter(countFiles()))
            : filesToProcess(pipe(filtered, opFilterExcludedFiles)).filter(countFiles());

        return files;
    }

    /**
     * Build the matcher for the files to exclude: `ignorePaths`, the enabled `ignorePathPresets`, and `--exclude`.
     */
    async function buildExcludeGlobMatcher(): Promise<GlobMatcher> {
        const { root } = cfg;
        const globsToExcludeRaw = [
            ...(configInfo.config.ignorePaths || []),
            ...(await calcIgnorePathGlobs(configInfo.config, toFileDirURL(root))),
            ...globInfo.excludeGlobs,
        ];
        const globsToExclude = globsToExcludeRaw.filter((g) => !globPattern(g).startsWith('!'));
        if (globsToExclude.length !== globsToExcludeRaw.length) {
            const globs = globsToExcludeRaw.map((g) => globPattern(g)).filter((g) => g.startsWith('!'));
            const msg = `Negative glob exclusions are not supported: ${globs.join(', ')}`;
            reporter.info(msg, MessageTypes.Warning);
        }
        return buildGlobMatcher(globsToExclude, root, true);
    }

    function isExcluded(filename: string, globMatcherExclude: GlobMatcher): boolean {
        if (cspellIsBinaryFile(toFileURL(filename))) {
            return true;
        }
        if (cfg.options.forceCheck) {
            return false;
        }
        const { root } = cfg;
        const absFilename = path.resolve(root, filename);
        const r = globMatcherExclude.matchEx(absFilename);

        if (r.matched) {
            const { glob, source } = extractGlobSource(r.pattern);
            if (calcVerboseLevel(cfg.options) > 0) {
                reporter.info(
                    `Excluded File: ${path.relative(root, absFilename)}; Excluded by ${glob} from ${source}`,
                    MessageTypes.Info,
                );
            }
        }

        return r.matched;
    }

    function filterOutExcludedFilesFn(globMatcherExclude: GlobMatcher): (file: string) => boolean {
        const patterns = globMatcherExclude.patterns;
        const excludeInfo = patterns
            .map(extractGlobSource)
            .map(({ glob, source }) => `Glob: ${glob} from ${source}`)
            .filter(util.uniqueFn());
        if (calcVerboseLevel(cfg.options) > 1) {
            reporter.info(`Exclusion Globs: \n    ${excludeInfo.join('\n    ')}\n`, MessageTypes.Info);
        }

        return (filename: string): boolean => !isExcluded(filename, globMatcherExclude);
    }

    result.files = await _determineFilesToCheck();
    return result;
}

interface GlobAndSource {
    glob: string;
    source: string | undefined;
}

function extractGlobSource(g: GlobPatternWithRoot | GlobPatternNormalized): GlobAndSource {
    const { glob, rawGlob, source } = <GlobPatternNormalized>g;
    return {
        glob: rawGlob || glob,
        source,
    };
}

function yesNo(value: boolean): 'Yes' | 'No' {
    return value ? 'Yes' : 'No';
}

function getLoggerFromReporter(reporter: Pick<FinalizedReporter, 'info' | 'error'>, useColor: boolean): Logger {
    const inspectOptions = { colors: useColor };
    const log: Logger['log'] = (...params) => {
        const msg = formatWithOptions(inspectOptions, ...params);
        reporter.info(msg, 'Info');
    };

    const error: Logger['error'] = (...params) => {
        const msg = formatWithOptions(inspectOptions, ...params);
        const err = { message: '', name: 'error', toString: () => '' };
        reporter.error(msg, err);
    };
    const warn: Logger['warn'] = (...params) => {
        const msg = formatWithOptions(inspectOptions, ...params);
        reporter.info(msg, 'Warning');
    };

    return {
        log,
        warn,
        error,
    };
}

async function generateGitIgnore(roots: string | string[] | undefined, root: string): Promise<GitIgnore> {
    const given = (typeof roots === 'string' ? [roots] : roots || []).filter((r) => !!r);
    const gitignoreRoots = given.length ? given : [(await findRepoRoot(root)) || root];
    return new GitIgnore(gitignoreRoots.map((p) => path.resolve(p)));
}

async function useFileLists(
    fileListFiles: string[],
    filterFiles: (file: string) => boolean,
    filterNotDir: (file: string) => Promise<boolean>,
): Promise<string[] | AsyncIterable<string>> {
    const files = readFileListFiles(fileListFiles);
    return pipeAsync(files, opFilter(filterFiles), opFilterAsync(filterNotDir));
}

function createIncludeFileFilterFn(
    includeGlobPatterns: Glob[] | undefined,
    root: string,
    dot: boolean | undefined,
): (file: string) => boolean {
    if (!includeGlobPatterns?.length) {
        return () => true;
    }
    const patterns = includeGlobPatterns.map((g) => (g === '.' ? '/**' : g));
    const options: GlobMatchOptions = { root, mode: 'include' };
    if (dot !== undefined) {
        options.dot = dot;
    }
    const globMatcher = new GlobMatcher(patterns, options);

    return (file: string) => globMatcher.match(file);
}

async function* concatAsyncIterables<T>(
    ...iterables: (AsyncIterable<T> | Iterable<T> | undefined)[]
): AsyncIterable<T> {
    for (const iter of iterables) {
        if (!iter) continue;
        yield* iter;
    }
}

async function writeDictionaryLog(): Promise<void> {
    const fieldsCsv = getEnvironmentVariable('CSPELL_ENABLE_DICTIONARY_LOG_FIELDS') || 'time, word, value';
    const fields = fieldsCsv.split(',').map((f) => f.trim());
    const header = fields.join(', ') + '\n';
    const lines = dictionaryCacheGetLog()
        .filter((d) => d.method === 'has')
        .map((d) => fields.map((f) => (f in d ? `${d[f as keyof typeof d]}` : '')).join(', '));
    const data = header + lines.join('\n') + '\n';
    const filename = getEnvironmentVariable('CSPELL_ENABLE_DICTIONARY_LOG_FILE') || 'cspell-dictionary-log.csv';

    await writeFileOrStream(filename, data);
}

function globPattern(g: Glob): string {
    return typeof g === 'string' ? g : g.glob;
}

function calcVerboseLevel(options: LintRequest['options']): number {
    return options.verboseLevel ?? (options.verbose ? 1 : 0);
}
