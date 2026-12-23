import { opMap, opTap, pipeAsync, toAsyncIterable } from '@cspell/cspell-pipe';
import type { CSpellReporter, CSpellSettings, RunResult } from '@cspell/cspell-types';
import { toFileDirURL } from '@cspell/url';
import type { CheckTextInfo, FeatureFlags, SuggestionsForWordResult, TraceWordResult } from 'cspell-lib';
import {
    checkTextDocument,
    getDefaultSettings,
    getGlobalSettingsAsync,
    mergeSettings,
    SuggestionError,
    suggestionsForWords,
    traceWordsAsync,
} from 'cspell-lib';

import { getReporter } from './cli-reporter.js';
import type { InitOptions } from './config/index.js';
import { configInit } from './config/index.js';
import { console } from './console.js';
import type { TimedSuggestionsForWordResult } from './emitters/suggestionsEmitter.js';
import { environmentKeys, getEnvironmentVariable } from './environment.js';
import { getFeatureFlags, parseFeatureFlags } from './featureFlags/index.js';
import { createLintRequest, extractUnknownWordsConfig, runLint } from './lint/index.js';
import type { CSpellReporterConfiguration } from './models.js';
import type { BaseOptions, LegacyOptions, LinterCliOptions, SuggestionOptions, TraceOptions } from './options.js';
import { fixLegacy } from './options.js';
import { simpleRepl } from './repl/index.js';
import { finalizeReporter } from './reporters/index.js';
import { readConfigOrThrow } from './util/configFileHelper.js';
import { fileInfoToDocument, readFileInfo } from './util/fileHelper.js';
import { readStdin } from './util/stdin.js';
import { getTimeMeasurer } from './util/timer.js';
import { resolveTrustLevel } from './util/trustLevel.js';
import * as util from './util/util.js';

export { listDictionaries } from './dictionaries/index.js';
export type { TraceResult } from 'cspell-lib';
export { IncludeExcludeFlag } from 'cspell-lib';

/**
 * The same shape as `NodeJS.ErrnoException`, declared here so the published types do not need `@types/node`.
 */
export interface AppError extends Error {
    errno?: number | undefined;
    code?: string | undefined;
    path?: string | undefined;
    syscall?: string | undefined;
}

export async function lint(
    fileGlobs: string[],
    options: LinterCliOptions,
    reporter?: CSpellReporter,
): Promise<RunResult> {
    options = fixLegacy(options);
    const unknownWordsConfig = extractUnknownWordsConfig(options);
    const root = options.root || getEnvironmentVariable(environmentKeys.CSPELL_ROOT);
    const rootOption = root ? { root } : undefined;
    const trustLevel = resolveTrustLevel(options.trustLevel);
    const useOptions = { ...options, ...unknownWordsConfig, ...rootOption, trustLevel };

    const reporterOptions: CSpellReporterConfiguration = { ...useOptions, console };
    const cfg = await createLintRequest(
        fileGlobs,
        useOptions,
        finalizeReporter(reporter) ?? getReporter({ ...useOptions, fileGlobs }, reporterOptions),
    );
    return runLint(cfg);
}

export async function* trace(words: string[], options: TraceOptions): AsyncIterableIterator<TraceWordResult> {
    options = fixLegacy(options);
    const iWords = options.stdin ? toAsyncIterable(words, readStdin()) : words;
    const { languageId, locale, allowCompoundWords, ignoreCase } = options;
    const configInfo = await readConfigOrThrow(options.config, resolveTrustLevel(options.trustLevel));
    const loadDefault = options.defaultConfiguration ?? configInfo.config.loadDefaultConfiguration ?? true;
    const additionalSettings: CSpellSettings = {};
    if (options.dictionary) {
        additionalSettings.dictionaries = options.dictionary;
    }

    const config = mergeSettings(
        await getDefaultSettings(loadDefault),
        await getGlobalSettingsAsync(),
        configInfo.config,
        additionalSettings,
    );
    yield* traceWordsAsync(iWords, config, util.clean({ languageId, locale, ignoreCase, allowCompoundWords }));
}

export type CheckTextResult = CheckTextInfo;

export async function checkText(filename: string, options: BaseOptions & LegacyOptions): Promise<CheckTextResult> {
    options = fixLegacy(options);
    const configInfo = await readConfigOrThrow(options.config, resolveTrustLevel(options.trustLevel));
    const fileInfo = await readFileInfo(filename);
    const { locale, languageId, validateDirectives } = options;
    const doc = fileInfoToDocument(fileInfo, languageId, locale);
    const settingsFromCommandLine = util.clean({
        languageId,
        language: locale,
        loadDefaultConfiguration: options.defaultConfiguration,
    });
    const settings = mergeSettings(configInfo.config, settingsFromCommandLine);
    const { stopConfigSearchAt } = configInfo;
    const envRoot = getEnvironmentVariable(environmentKeys.CSPELL_ROOT);
    const root = envRoot ? toFileDirURL(envRoot) : undefined;
    return checkTextDocument(doc, util.clean({ validateDirectives, stopConfigSearchAt, root }), settings);
}

export async function* suggestions(
    words: string[],
    options: SuggestionOptions,
): AsyncIterable<TimedSuggestionsForWordResult> {
    options = fixLegacy(options);
    const configInfo = await readConfigOrThrow(options.config, resolveTrustLevel(options.trustLevel));
    let timer: undefined | (() => number);
    function tapStart() {
        timer = getTimeMeasurer();
    }
    function mapStart<T>(v: T) {
        tapStart();
        return v;
    }
    function mapEnd(v: SuggestionsForWordResult): TimedSuggestionsForWordResult {
        const elapsedTimeMs = timer?.();
        return elapsedTimeMs ? { ...v, elapsedTimeMs } : v;
    }
    const iWords = options.repl
        ? pipeAsync(toAsyncIterable(words, simpleRepl()), opTap(tapStart))
        : options.useStdin
          ? pipeAsync(toAsyncIterable(words, readStdin()), opTap(tapStart))
          : words.map(mapStart);
    try {
        const results = pipeAsync(
            suggestionsForWords(iWords, util.clean({ ...options }), configInfo.config),
            opMap(mapEnd),
        );
        yield* results;
    } catch (e) {
        if (!(e instanceof SuggestionError)) throw e;
        console.error(e.message);
        process.exitCode = 1;
    }
}

export function createInit(options: InitOptions): Promise<void> {
    return configInit(options);
}

function registerApplicationFeatureFlags(): FeatureFlags {
    const ff = getFeatureFlags();
    const flags = [{ name: 'timer', description: 'Display elapsed time for command.' }];
    flags.forEach((flag) => ff.register(flag));
    return ff;
}

export function parseApplicationFeatureFlags(flags: string[] | undefined): FeatureFlags {
    const ff = registerApplicationFeatureFlags();
    return parseFeatureFlags(flags, ff);
}
