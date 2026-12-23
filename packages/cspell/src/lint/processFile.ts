import { formatWithOptions } from 'node:util';

import { indent, unindent } from '@streetsidesoftware/unindent';
import type { ChalkInstance } from 'chalk';
import type {
    CSpellSettings,
    CSpellSettingsWithSourceTrace,
    Document,
    ImportFileRef,
    ImportFileRefWithError,
    Issue,
    SpellCheckFileResult,
    TextDocumentOffset,
    ValidationIssue,
} from 'cspell-lib';
import {
    extractDependencies,
    extractImportRefs,
    MessageTypes,
    spellCheckDocument,
    Text as cspellText,
} from 'cspell-lib';

import type { LintFileResult, ProcessFileReporter } from '../reporters/LintFileResult.js';
import { mergeReportIssueOptions, ReportItemCollector } from '../reporters/reporters.js';
import type { ConfigInfo, DocumentConfigOptions } from '../request/index.js';
import type { NodeError } from '../util/errors.js';
import { toError } from '../util/errors.js';
import { extractContext } from '../util/extractContext.js';
import { fileInfoToDocument, readFileInfo, relativeToCwd } from '../util/fileHelper.js';
import { getTimeMeasurer } from '../util/timer.js';
import * as util from '../util/util.js';
import { wordWrapAnsiText } from '../util/wrap.js';
import type { CSpellLintResultCache } from './cache/index.js';
import { LinterError } from './LinterError.js';
import type { LintRequest } from './LintRequest.js';
import type { FileToProcess, PrefetchResult } from './types.js';

/**
 * The config errors and warnings that were reported in this run, so each is reported once.
 */
export interface ReportedConfigProblems {
    readonly configErrors: Set<string>;
    readonly configWarnings: Set<string>;
}

export interface ProcessFileOptions extends ReportedConfigProblems {
    readonly configInfo: ConfigInfo;
    readonly documentConfigOptions: DocumentConfigOptions;
    readonly verboseLevel: number;
    readonly useColor: boolean;
    readonly cfg: LintRequest;
    readonly chalk: ChalkInstance;
    readonly userSettings: CSpellSettingsWithSourceTrace;
}

export async function processFile(
    file: FileToProcess,
    cache: CSpellLintResultCache,
    prefetch: PrefetchResult | undefined,
    processFileOptions: ProcessFileOptions,
): Promise<LintFileResult> {
    if (prefetch?.fileResult) return prefetch.fileResult;
    const { filename } = file;

    const { cfg, configInfo, documentConfigOptions, userSettings } = processFileOptions;

    const getElapsedTimeMs = getTimeMeasurer();
    const reportIssueOptions = prefetch?.reportIssueOptions;
    const cachedResult = await cache.getCachedLintResults(filename);
    if (cachedResult) {
        return {
            ...cachedResult,
            elapsedTimeMs: getElapsedTimeMs(),
            reportIssueOptions: { ...cachedResult.reportIssueOptions, ...reportIssueOptions },
        };
    }

    const result: LintFileResult = {
        fileInfo: {
            filename,
        },
        issues: [],
        processed: false,
        errors: 0,
        configErrors: 0,
        elapsedTimeMs: 0,
        reportIssueOptions,
        reportItems: undefined,
    };

    const reporter = new ReportItemCollector(result);

    const fileInfo = prefetch?.fileInfo || (await readFileInfo(filename, undefined, true));
    if (fileInfo.errorCode) {
        if (fileInfo.errorCode !== 'EISDIR' && cfg.options.mustFindFiles) {
            const err = new LinterError(`File not found: "${filename}"`);
            reporter.error('Linter:', err);
            result.errors += 1;
        }
        return result;
    }

    const doc = fileInfoToDocument(fileInfo, cfg.options.languageId, cfg.locale);
    const { text } = fileInfo;
    result.fileInfo = fileInfo;

    let spellResult: Partial<SpellCheckFileResult> = {};
    try {
        const { showSuggestions: generateSuggestions, validateDirectives, skipValidation, forceCheck } = cfg.options;
        const numSuggestions = configInfo.config.numSuggestions ?? 5;
        const { configLoader, root, stopConfigSearchAt } = documentConfigOptions;
        const validateOptions = util.clean({
            generateSuggestions,
            numSuggestions,
            validateDirectives,
            skipValidation,
            forceCheck,
            configLoader,
            root,
            stopConfigSearchAt,
        });
        const r = await spellCheckDocument(doc, validateOptions, userSettings);
        // console.warn('filename: %o %o', path.relative(process.cwd(), filename), r.perf);
        spellResult = r;
        if (r.errors?.length) {
            throw r.errors[0];
        }
        result.processed = r.checked;
        result.perf = r.perf ? { ...r.perf } : undefined;
        result.issues = cspellText.calculateTextDocumentOffsets(doc.uri, text, r.issues).map(mapIssue);
    } catch (e) {
        reporter.error(`Failed to process "${filename}"`, toError(e));
        result.errors += 1;
    }
    result.elapsedTimeMs = getElapsedTimeMs();

    const config = spellResult.settingsUsed ?? {};
    result.reportIssueOptions = mergeReportIssueOptions(
        spellResult.settingsUsed || configInfo.config,
        reportIssueOptions,
    );

    result.configErrors += reportSpellingResultConfigErrors(reporter, spellResult, processFileOptions);
    reportConfigWarnings(reporter, config, processFileOptions);

    reportCheckResult(result, doc, spellResult, config, processFileOptions);

    const dep = calcDependencies(config);

    await cache.setCachedLintResults(result, dep.files);
    return result;

    function mapIssue(issue: TextDocumentOffset & ValidationIssue): Issue {
        const { doc: _, ...tdo } = issue;
        const context = cfg.showContext ? extractContext(tdo, cfg.showContext) : undefined;
        return util.clean({ ...tdo, context });
    }
}

export function reportCheckResult(
    result: LintFileResult,
    _doc: Document,
    spellResult: Partial<SpellCheckFileResult>,
    config: CSpellSettingsWithSourceTrace,
    processFileOptions: ProcessFileOptions,
): void {
    const { configInfo, verboseLevel, useColor, cfg, chalk } = processFileOptions;
    const elapsed = result.elapsedTimeMs || 0;
    const dictionaries = config.dictionaries || [];

    const reporter = new ReportItemCollector(result);

    if (verboseLevel > 1) {
        const configUsed = spellResult.localConfigFilepath
            ? relativeToCwd(spellResult.localConfigFilepath, cfg.root)
            : configInfo.urls.map((url) => relativeToCwd(url, cfg.root)).join(', ') || 'None found';
        const dictsUsed = [...dictionaries]
            .sort()
            .map((name) => chalk.green(name))
            .join(', ');
        const msg = unindent`
                    File type: ${config.languageId}, Language: ${config.language}, Issues: ${
                        result.issues.length
                    } ${elapsed.toFixed(2)}ms
                    Config file Used: ${configUsed}
                    Dictionaries Used:
                      ${wordWrapAnsiText(dictsUsed, 70)}`;
        reporter.info(indent(msg, '  '), MessageTypes.Info);
    }

    if (cfg.options.debug) {
        const { enabled, language, languageId, dictionaries } = config;
        const useConfig = { languageId, enabled, language, dictionaries };
        const msg = unindent`\
                Debug Config: ${formatWithOptions({ depth: 2, colors: useColor }, useConfig)}`;
        reporter.debug(msg);
    }
}

interface ConfigDependencies {
    files: string[];
}

function calcDependencies(config: CSpellSettings): ConfigDependencies {
    const { configFiles, dictionaryFiles } = extractDependencies(config);

    return { files: [...configFiles, ...dictionaryFiles] };
}

function reportImportErrors(
    reporter: ProcessFileReporter,
    errors: ImportFileRefWithError[],
    processFileOptions: ProcessFileOptions,
): number {
    let count = 0;
    for (const ref of errors) {
        count += reportImportError(reporter, ref.error, processFileOptions);
    }
    return count;
}

/**
 * @returns 1 if the error was reported, 0 if it was reported before.
 */
function reportImportError(reporter: ProcessFileReporter, error: Error, reported: ReportedConfigProblems): number {
    const { configErrors } = reported;
    const key = error.toString();
    if (configErrors.has(key)) return 0;
    configErrors.add(key);
    reporter.error('Configuration', error);
    return 1;
}

function reportSpellingResultConfigErrors(
    reporter: ProcessFileReporter,
    spellResult: Partial<SpellCheckFileResult>,
    processFileOptions: ProcessFileOptions,
): number {
    const { configErrors } = processFileOptions;
    let count = reportImportErrors(reporter, spellResult.configErrors || [], processFileOptions);

    const dictionaryErrors = [...(spellResult.dictionaryErrors || [])];
    for (const [dictName, dictErrors] of dictionaryErrors) {
        const msg = `Dictionary Error with (${dictName})`;
        dictErrors.forEach((error) => {
            const key = msg + error.toString();
            if (configErrors.has(key)) return;
            configErrors.add(key);
            count += 1;
            reporter.error(msg, error);
        });
    }

    return count;
}

/**
 * Report each config file's error and warnings once per run.
 * @returns the number of errors reported.
 */
export function reportConfigProblems(
    reporter: ProcessFileReporter,
    config: CSpellSettingsWithSourceTrace,
    reported: ReportedConfigProblems,
): number {
    let count = 0;
    for (const ref of extractImportRefs(config)) {
        if (ref.error) count += reportImportError(reporter, ref.error, reported);
        reportImportWarnings(reporter, ref, reported);
    }
    return count;
}

/**
 * Report each config file's warnings once per run.
 * A file's errors come from its spell check result.
 */
function reportConfigWarnings(
    reporter: ProcessFileReporter,
    config: CSpellSettingsWithSourceTrace,
    processFileOptions: ProcessFileOptions,
): void {
    for (const ref of extractImportRefs(config)) {
        reportImportWarnings(reporter, ref, processFileOptions);
    }
}

function reportImportWarnings(
    reporter: ProcessFileReporter,
    ref: ImportFileRef,
    reported: ReportedConfigProblems,
): void {
    const { configWarnings } = reported;
    for (const warning of ref.warnings ?? []) {
        const message = `${configWarningText(warning)}\n  File: "${relativeToCwd(ref.filename)}"`;
        if (configWarnings.has(message)) continue;
        configWarnings.add(message);
        reporter.warning(message, warning);
    }
}

function configWarningText(warning: Error): string {
    if (!isLegacyGlobBehaviorWarning(warning)) return warning.message;
    return (
        'The `--root` option causes globs in this config file to use legacy behavior ' +
        'that will change in an upcoming version. ' +
        'Use "globRoot": "${root}" to keep the legacy behavior and ' +
        `"globRoot": "${warning.globRoot}" to use the new behavior.`
    );
}

/**
 * The legacy glob behavior warning that cspell-lib records on a config file.
 * cspell always uses the cspell-lib of its own version, so the two agree on its shape.
 */
interface LegacyGlobBehaviorWarning extends NodeError {
    readonly code: 'legacy-glob-behavior';
    readonly globRoot: string;
}

function isLegacyGlobBehaviorWarning(warning: NodeError): warning is LegacyGlobBehaviorWarning {
    return warning.code === 'legacy-glob-behavior';
}
