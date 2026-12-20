import { isAsyncIterable } from '@cspell/cspell-pipe';
import { opMap, pipe } from '@cspell/cspell-pipe/sync';
import type { CSpellSettings, CSpellSettingsWithSourceTrace, RunResult } from '@cspell/cspell-types';
import type { ChalkInstance } from 'chalk';
import type { StopAtLocation } from 'cspell-lib';
import { isIgnoredByPresets, shouldCheckDocument } from 'cspell-lib';

import type { LintFileReporter, LintFileResult } from '../reporters/LintFileResult.js';
import type { LintReporter } from '../reporters/reporters.js';
import { extractReporterIssueOptions, replayReportItems, ReportItemCollector } from '../reporters/reporters.js';
import type { ConfigInfo } from '../util/configFileHelper.js';
import { applicationAssert, toApplicationError } from '../util/errors.js';
import { filenameToUri, getFileSize, isBinaryFile, readFileInfo, relativeToCwd } from '../util/fileHelper.js';
import { prefetchIterable } from '../util/prefetch.js';
import type { SymlinkChecker } from '../util/symlinks.js';
import { createSymlinkChecker } from '../util/symlinks.js';
import { getTimeMeasurer } from '../util/timer.js';
import { sizeToNumber } from '../util/unitNumbers.js';
import type { CSpellLintResultCache, LintCacheSettings } from './cache/index.js';
import { createLintResultCache } from './cache/index.js';
import { readDiff } from './diff.js';
import { LinterError } from './LinterError.js';
import type { LintRequest } from './LintRequest.js';
import type { ProcessFileOptions } from './processFile.js';
import { processFile } from './processFile.js';
import type {
    FileToProcess,
    PFCached,
    PFFile,
    PFSkipped,
    PrefetchFileResult,
    ProcessPrefetchFileResult,
} from './types.js';

const BATCH_FETCH_SIZE = 12;
const BATCH_PROCESS_SIZE = 1;

interface PrefetchConfig {
    readonly root: LintRequest['root'];
    readonly rootUrl: URL;
    readonly maxFileSize: LintRequest['maxFileSize'];
    readonly forceCheck: boolean;
    readonly stopConfigSearchAt: readonly (URL | StopAtLocation)[] | undefined;
    readonly symlinks: SymlinkChecker;
    readonly followSymlinks: boolean;
    readonly verbose: boolean;
    readonly languageId: string | undefined;
    readonly locale: string | undefined;
    readonly config: CSpellSettings;
    readonly cache: CSpellLintResultCache;
}

function prefetch(fileToProcess: FileToProcess, cfg: PrefetchConfig): PrefetchFileResult {
    const { filename } = fileToProcess;
    const url = filenameToUri(filename, cfg.root);
    if (isBinaryFile(url)) {
        return {
            ...fileToProcess,
            result: Promise.resolve({ skip: true, skipReason: 'Binary file.' }),
        };
    }
    if (!cfg.forceCheck && isIgnoredByPresets(url, cfg.rootUrl, cfg.config)) {
        return {
            ...fileToProcess,
            result: Promise.resolve({ skip: true, skipReason: 'Excluded by ignorePathPresets.' }),
        };
    }
    const reportIssueOptions = extractReporterIssueOptions(cfg.config);

    async function fetch(): Promise<PFCached | PFFile | PFSkipped> {
        const getElapsedTimeMs = getTimeMeasurer();
        if (!cfg.followSymlinks && (await cfg.symlinks.isReachedThroughSymlink(filename))) {
            const skipReason = 'referenced by a symbolic link, use --follow-symlinks to check it';
            if (cfg.forceCheck) {
                const error = new LinterError(`File ${skipReason}: "${filename}"`);
                return { skip: true, skipReason, error } as const;
            }
            return { skip: true, skipReason: cfg.verbose ? skipReason : undefined } as const;
        }
        const cachedResult = await cfg.cache.getCachedLintResults(filename);
        if (cachedResult) {
            const fileResult = { ...cachedResult, elapsedTimeMs: getElapsedTimeMs() };
            return { fileResult };
        }
        const { languageId, locale } = cfg;
        const checkResult = await shouldCheckDocument(
            { uri: url.href, languageId, locale },
            { forceCheck: cfg.forceCheck, stopConfigSearchAt: cfg.stopConfigSearchAt, root: cfg.rootUrl },
            cfg.config,
        );
        if (!checkResult.shouldCheck) {
            return { skip: true, skipReason: checkResult.reason || 'Ignored by configuration.' } as const;
        }
        const maxFileSize = processMaxFileSize(cfg.maxFileSize ?? checkResult.settings.maxFileSize);
        if (maxFileSize) {
            const size = await getFileSize(filename);
            if (size > maxFileSize) {
                return {
                    skip: true,
                    skipReason: `File exceeded max file size of ${maxFileSize.toLocaleString()}`,
                } as const;
            }
        }
        const fileInfo = await readFileInfo(filename, undefined, true);
        return { fileInfo, reportIssueOptions };
    }

    const result: Promise<PFCached | PFFile | PFSkipped | Error> = fetch().catch((e) => toApplicationError(e));
    return { ...fileToProcess, result };
}

export interface ProcessFilesOptions {
    readonly lintReporter: LintReporter;
    readonly configInfo: ConfigInfo;
    readonly verboseLevel: number;
    readonly useColor: boolean;
    readonly cfg: LintRequest;
    readonly configErrors: Set<string>;
    readonly configWarnings: Set<string>;
    readonly chalk: ChalkInstance;
    readonly userSettings: CSpellSettingsWithSourceTrace;
    readonly cacheSettings: LintCacheSettings;
    readonly symlinks?: SymlinkChecker | undefined;
    /**
     * Read files referenced by symbolic links.
     */
    readonly followSymlinks?: boolean | undefined;
}

export async function processFiles(
    files: FileToProcess[] | AsyncIterable<FileToProcess>,
    options: ProcessFilesOptions,
): Promise<RunResult> {
    const status: RunResult = runResult();
    const diff = options.cfg.options.diff;
    const patch = diff === undefined ? undefined : await readDiff(diff, options.cfg.root);
    // Limits apply to the selected lines, so cached issues belong to a specific patch.
    const { cacheSettings } = options;
    const settings = patch
        ? { ...cacheSettings, contextTag: JSON.stringify([cacheSettings.contextTag, patch.fingerprint]) }
        : cacheSettings;
    const cache = await createLintResultCache(settings, options.cfg.showContext);
    const failFast = options.cfg.options.failFast ?? options.configInfo.config.failFast ?? false;
    const reporter: LintFileReporter = options.lintReporter;
    const prefetchConfig: PrefetchConfig = {
        root: options.cfg.root,
        rootUrl: options.cfg.rootUrl,
        maxFileSize: options.cfg.maxFileSize,
        forceCheck: !!options.cfg.options.forceCheck,
        stopConfigSearchAt: options.configInfo.stopConfigSearchAt,
        symlinks: options.symlinks ?? createSymlinkChecker(options.cfg.root),
        followSymlinks: !!options.followSymlinks,
        verbose: options.verboseLevel > 0,
        languageId: options.cfg.options.languageId || undefined,
        locale: options.cfg.locale || undefined,
        config: options.configInfo.config,
        cache,
    };
    const processFileOptionsGeneral: ProcessFileOptions = {
        chalk: options.chalk,
        configInfo: options.configInfo,
        cfg: options.cfg,
        verboseLevel: options.verboseLevel,
        useColor: options.useColor,
        configErrors: options.configErrors,
        configWarnings: options.configWarnings,
        // We could use the cli settings here but it is much slower.
        // userSettings: cfg.cspellSettingsFromCliOptions,
        userSettings: options.configInfo.config,
        addedLines: patch?.added,
    };

    function* prefetchFiles(files: FileToProcess[]): Iterable<PrefetchFileResult> {
        const iter = prefetchIterable(
            pipe(
                files,
                opMap((file) => prefetch(file, prefetchConfig)),
            ),
            BATCH_FETCH_SIZE,
        );
        yield* iter;
    }

    async function* prefetchFilesAsync(
        files: FileToProcess[] | AsyncIterable<FileToProcess>,
    ): AsyncIterable<PrefetchFileResult> {
        for await (const file of files) {
            yield prefetch(file, prefetchConfig);
        }
    }

    const emptyResult: LintFileResult = {
        fileInfo: { filename: '' },
        issues: [],
        processed: false,
        errors: 0,
        configErrors: 0,
        elapsedTimeMs: 1,
        reportIssueOptions: undefined,
        reportItems: undefined,
    };

    async function processPrefetchFileResult(pf: PrefetchFileResult): Promise<ProcessPrefetchFileResult> {
        const { filename, sequence, sequenceSize, result: pFetchResult } = pf;
        const getElapsedTimeMs = getTimeMeasurer();
        const fetchResult = await pFetchResult;
        if (fetchResult instanceof Error) {
            throw fetchResult;
        }
        const fileNum = sequence + 1;
        reporter.emitProgressBegin(filename, fileNum, pf.sequenceSize ?? sequence);
        if (fetchResult?.skip) {
            const result: LintFileResult = {
                ...emptyResult,
                fileInfo: { filename },
                elapsedTimeMs: getElapsedTimeMs(),
                skippedReason: fetchResult.skipReason,
            };
            if (fetchResult.error) {
                new ReportItemCollector(result).error('Linter:', fetchResult.error);
                result.errors = 1;
            }
            return { filename, sequence, sequenceSize, result };
        }
        const result = await processFile(pf, cache, fetchResult, processFileOptionsGeneral);
        return { filename, sequence, sequenceSize, result };
    }

    async function* loadAndProcessFiles(): AsyncIterable<ProcessPrefetchFileResult> {
        if (isAsyncIterable(files)) {
            for await (const pf of prefetchFilesAsync(files)) {
                yield processPrefetchFileResult(pf);
            }
            return;
        }
        if (BATCH_PROCESS_SIZE <= 1) {
            for (const pf of prefetchFiles(files)) {
                await pf.result; // force one at a time
                yield processPrefetchFileResult(pf);
            }
            return;
        }
        yield* pipe(
            prefetchIterable(
                pipe(
                    prefetchFiles(files),
                    opMap(async (pf) => processPrefetchFileResult(pf)),
                ),
                BATCH_PROCESS_SIZE,
            ),
        );
    }

    for await (const processed of loadAndProcessFiles()) {
        const { filename, sequence, sequenceSize, result } = processed;
        replayReportItems(result, reporter);
        status.files += 1;
        status.cachedFiles = (status.cachedFiles || 0) + (result.cached ? 1 : 0);
        status.skippedFiles = (status.skippedFiles || 0) + (result.processed ? 0 : 1);
        const fileNum = sequence + 1;
        const numIssues = reporter.emitProgressComplete(filename, fileNum, sequenceSize ?? fileNum, result);
        if (numIssues || result.errors) {
            status.filesWithIssues.add(relativeToCwd(filename, options.cfg.root));
            status.issues += numIssues;
            status.errors += result.errors;
            if (failFast) {
                return status;
            }
        }
        status.errors += result.configErrors;
    }

    await cache.reconcile();
    return status;
}

function processMaxFileSize(value: number | string | undefined): number | undefined {
    if (!value) return undefined;
    if (typeof value === 'number') return value;
    const num = sizeToNumber(value);
    applicationAssert(!Number.isNaN(num), `Invalid max file size: "${value}"`);
    return num;
}

export function runResult(init: Partial<RunResult> = {}): RunResult {
    const {
        files = 0,
        filesWithIssues = new Set<string>(),
        issues = 0,
        errors = 0,
        cachedFiles = 0,
        skippedFiles = 0,
    } = init;
    return { files, filesWithIssues, issues, errors, cachedFiles, skippedFiles };
}
