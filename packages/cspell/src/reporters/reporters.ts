import assert from 'node:assert';

import type {
    CSpellReporter,
    CSpellReporterModule,
    CSpellSettings,
    FeaturesSupportedByReporter,
    FileSettings,
    Issue,
    ProgressFileComplete,
    ReporterConfiguration,
    ReporterSettings,
    ReportIssueOptions,
    RunResult,
} from '@cspell/cspell-types';
import { IssueType, MessageTypes, unknownWordsChoices } from '@cspell/cspell-types';
import { dynamicImport, importResolveModuleName } from '@cspell/dynamic-import';

import type { ConfigTrustLevel } from '../options.js';
import { pkgDir } from '../pkgInfo.js';
import { applicationAssert, ApplicationError, toError } from '../util/errors.js';
import { clean } from '../util/util.js';
import type {
    FinalizedReporter,
    LintFileReporter,
    LintFileResult,
    ProcessFileReporter,
    ReportItem,
    ReportItemsCollection,
} from './LintFileResult.js';

function filterFeatureIssues(
    features: FeaturesSupportedByReporter | undefined,
    issue: Issue,
    reportOptions?: ReportIssueOptions,
): boolean {
    if (issue.issueType === IssueType.directive) {
        return (features?.issueType && reportOptions?.validateDirectives) || false;
    }
    if (features?.unknownWords) {
        return true;
    }
    if (!reportOptions) {
        // If no options are provided, report the issue.
        return true;
    }
    // The reporter doesn't support the `unknownWords` feature. Handle the logic here.
    if (
        issue.isFlagged ||
        !reportOptions.unknownWords ||
        reportOptions.unknownWords === unknownWordsChoices.ReportAll
    ) {
        return true;
    }
    if (issue.hasPreferredSuggestions && reportOptions.unknownWords !== unknownWordsChoices.ReportFlagged) {
        return true;
    }
    if (issue.hasSimpleSuggestions && reportOptions.unknownWords === unknownWordsChoices.ReportSimple) {
        return true;
    }
    return false;
}

function handleIssue(reporter: CSpellReporter, issue: Issue, reportOptions?: ReportIssueOptions | undefined): void {
    if (!reporter.issue) return;
    if (!filterFeatureIssues(reporter.features, issue, reportOptions)) {
        // The reporter does not want to handle this issue.
        return;
    }
    if (!reporter.features?.contextGeneration && !issue.context) {
        issue = { ...issue };
        issue.context = issue.line; // Ensure context is always set if the reporter does not support context generation.
    }
    return reporter.issue(issue, reportOptions);
}

/** The name of a package, without a path into it. */
const regExpPackageName = /^(?:@[\w~-][\w.~-]*\/)?[\w~-][\w.~-]*$/;

/**
 * Load the reporters.
 *
 * At `zero`, a reporter must be `default` or a package found from cspell's own folder.
 */
export async function loadReporters(
    reporters: FileSettings['reporters'],
    defaultReporter: CSpellReporter,
    config: ReporterConfiguration,
    trustLevel: ConfigTrustLevel,
): Promise<ReadonlyArray<CSpellReporter>> {
    async function loadReporter(reporterSettings: ReporterSettings): Promise<CSpellReporter | undefined> {
        if (reporterSettings === 'default') return defaultReporter;
        if (!Array.isArray(reporterSettings)) {
            reporterSettings = [reporterSettings];
        }
        const [moduleName, settings] = reporterSettings;

        try {
            const { getReporter }: CSpellReporterModule = await importReporter(moduleName, trustLevel);
            return getReporter(settings, config);
        } catch (e: unknown) {
            throw new ApplicationError(`Failed to load reporter ${moduleName}: ${toError(e).message}`);
        }
    }

    reporters = !reporters || !reporters.length ? ['default'] : [...reporters];

    const loadedReporters = await Promise.all(reporters.map(loadReporter));
    return loadedReporters.filter((v: CSpellReporter | undefined): v is CSpellReporter => v !== undefined);
}

function importReporter(moduleName: string, trustLevel: ConfigTrustLevel): Promise<CSpellReporterModule> {
    if (trustLevel !== 'zero') return dynamicImport(moduleName, [process.cwd(), pkgDir]);
    const url = resolveInstalledPackage(moduleName);
    applicationAssert(
        url,
        'It can\'t be used at the trust level "zero". A reporter must be "default" or the name of a package installed with cspell.',
    );
    return dynamicImport(url, undefined);
}

/**
 * Find a package from cspell's own folder, never from the current folder.
 * @returns `undefined` when it isn't found, or when `moduleName` is a path or a URL.
 */
function resolveInstalledPackage(moduleName: string): URL | undefined {
    if (!regExpPackageName.test(moduleName)) return undefined;
    try {
        return importResolveModuleName(moduleName, [pkgDir]);
    } catch {
        return undefined;
    }
}

export function finalizeReporter(reporter: undefined): undefined;
export function finalizeReporter(reporter: CSpellReporter): FinalizedReporter;
export function finalizeReporter(reporter: CSpellReporter | undefined): FinalizedReporter | undefined;
export function finalizeReporter(reporter: CSpellReporter | undefined): FinalizedReporter | undefined {
    if (!reporter) return undefined;

    if (reporterIsFinalized(reporter)) {
        return reporter;
    }

    const final: FinalizedReporter = {
        issue: (...params) => reporter.issue?.(...params),
        info: (...params) => reporter.info?.(...params),
        debug: (...params) => reporter.debug?.(...params),
        progress: (...params) => reporter.progress?.(...params),
        error: (...params) => reporter.error?.(...params),
        warning: (message, warning) =>
            reporter.warning ? reporter.warning(message, warning) : reporter.info?.(message, MessageTypes.Warning),
        result: (...params) => reporter.result?.(...params),
        features: reporter.features,
    };

    return final;
}

function reporterIsFinalized(reporter: CSpellReporter | FinalizedReporter | undefined): reporter is FinalizedReporter {
    return (
        (!!reporter &&
            reporter.features &&
            typeof reporter.issue === 'function' &&
            typeof reporter.info === 'function' &&
            typeof reporter.debug === 'function' &&
            typeof reporter.error === 'function' &&
            typeof reporter.warning === 'function' &&
            typeof reporter.progress === 'function' &&
            typeof reporter.result === 'function') ||
        false
    );
}

type ReportIssueOptionsKeyMap = Required<{ [K in keyof ReportIssueOptions]: K }>;

const reportIssueOptionsKeyMap: ReportIssueOptionsKeyMap = {
    unknownWords: 'unknownWords',
    validateDirectives: 'validateDirectives',
    showContext: 'showContext',
};

function setValue<K extends keyof ReportIssueOptions>(
    options: ReportIssueOptions,
    key: K,
    value: ReportIssueOptions[K] | undefined,
) {
    if (value !== undefined) {
        options[key] = value;
    }
}

export function extractReporterIssueOptions(settings: CSpellSettings | ReportIssueOptions): ReportIssueOptions {
    const src: ReportIssueOptions = settings as ReportIssueOptions;
    const options: ReportIssueOptions = {} as ReportIssueOptions;
    for (const key in reportIssueOptionsKeyMap) {
        const k = key as keyof ReportIssueOptionsKeyMap;
        setValue(options, k, src[k]);
    }
    return options;
}

export function mergeReportIssueOptions(
    a: ReportIssueOptions | CSpellSettings,
    b: ReportIssueOptions | undefined,
): ReportIssueOptions {
    const options: ReportIssueOptions = extractReporterIssueOptions(a);
    if (!b) return options;
    for (const key in reportIssueOptionsKeyMap) {
        const k = key as keyof ReportIssueOptions;
        setValue(options, k, b[k]);
    }
    return options;
}

export class LintReporter {
    #reporters: FinalizedReporter[] = [];
    #config: ReporterConfiguration;
    #finalized: boolean = false;

    constructor(
        readonly defaultReporter: CSpellReporter,
        config: ReporterConfiguration,
    ) {
        this.#config = config;
        if (defaultReporter) {
            this.#reporters.push(finalizeReporter(defaultReporter));
        }
    }

    get config(): ReporterConfiguration {
        return this.#config;
    }

    set config(config: ReporterConfiguration) {
        assert(!this.#finalized, 'Cannot change the configuration of a finalized reporter');
        this.#config = config;
    }

    issue(issue: Issue, reportOptions?: ReportIssueOptions): void {
        for (const reporter of this.#reporters) {
            handleIssue(reporter, issue, reportOptions);
        }
    }

    info(...params: Parameters<FinalizedReporter['info']>): void {
        for (const reporter of this.#reporters) {
            reporter.info(...params);
        }
    }

    debug(...params: Parameters<FinalizedReporter['debug']>): void {
        for (const reporter of this.#reporters) {
            reporter.debug(...params);
        }
    }

    error(...params: Parameters<FinalizedReporter['error']>): void {
        for (const reporter of this.#reporters) {
            reporter.error(...params);
        }
    }

    warning(...params: Parameters<FinalizedReporter['warning']>): void {
        for (const reporter of this.#reporters) {
            reporter.warning(...params);
        }
    }

    progress(...params: Parameters<FinalizedReporter['progress']>): void {
        for (const reporter of this.#reporters) {
            reporter.progress(...params);
        }
    }

    async result(result: RunResult): Promise<void> {
        await Promise.all(this.#reporters.map((reporter) => reporter.result?.(result)));
    }

    get features(): FeaturesSupportedByReporter {
        return {
            unknownWords: true,
            issueType: true,
        };
    }

    async loadReportersAndFinalize(reporters: FileSettings['reporters'], trustLevel: ConfigTrustLevel): Promise<void> {
        assert(!this.#finalized, 'Cannot change the configuration of a finalized reporter');
        const loaded = await loadReporters(reporters, this.defaultReporter, this.config, trustLevel);
        this.#reporters = [...new Set(loaded)].map((reporter) => finalizeReporter(reporter));
    }

    emitProgressBegin(filename: string, fileNum: number, fileCount: number): void {
        this.progress({
            type: 'ProgressFileBegin',
            fileNum,
            fileCount,
            filename,
        });
    }

    emitProgressComplete(filename: string, fileNum: number, fileCount: number, result: LintFileResult): number {
        const filteredIssues = result.issues.filter((issue) =>
            filterFeatureIssues({ issueType: true }, issue, result.reportIssueOptions),
        );
        const numIssues = filteredIssues.length;

        for (const reporter of this.#reporters) {
            const progress: ProgressFileComplete = clean({
                type: 'ProgressFileComplete',
                fileNum,
                fileCount,
                filename,
                elapsedTimeMs: result.elapsedTimeMs,
                processed: result.processed,
                skippedReason: result.skippedReason,
                numErrors: numIssues || result.errors,
                cached: result.cached,
                perf: result.perf,
                issues: reporter.features && result.issues,
                reportIssueOptions: reporter.features && result.reportIssueOptions,
            });
            reporter.progress(progress);
        }

        // Show the spelling errors after emitting the progress.
        result.issues.forEach((issue) => this.issue(issue, result.reportIssueOptions));

        return numIssues;
    }
}

export class ReportItemCollector implements ProcessFileReporter {
    #collection: ReportItemsCollection;

    constructor(collection: ReportItemsCollection) {
        this.#collection = collection;
    }

    get #items(): ReportItem[] {
        if (!this.#collection.reportItems) {
            this.#collection.reportItems = [];
        }
        return this.#collection.reportItems;
    }

    get items(): ReadonlyArray<ReportItem> | undefined {
        return this.#collection.reportItems;
    }

    info(...params: Parameters<FinalizedReporter['info']>): void {
        this.#items.push({ type: 'info', payload: params });
    }

    debug(...params: Parameters<FinalizedReporter['debug']>): void {
        this.#items.push({ type: 'debug', payload: params });
    }

    error(...params: Parameters<FinalizedReporter['error']>): void {
        this.#items.push({ type: 'error', payload: params });
    }

    warning(...params: Parameters<FinalizedReporter['warning']>): void {
        this.#items.push({ type: 'warning', payload: params });
    }
}

export function replayReportItems(reportItemsCollection: ReportItemsCollection, reporter: LintFileReporter): void {
    const items = reportItemsCollection.reportItems;
    if (!items) return;
    for (const item of items) {
        switch (item.type) {
            case 'info': {
                reporter.info(...item.payload);
                break;
            }
            case 'debug': {
                reporter.debug(...item.payload);
                break;
            }
            case 'error': {
                reporter.error(...item.payload);
                break;
            }
            case 'warning': {
                reporter.warning(...item.payload);
                break;
            }
        }
    }
}
