import { opMap, opTap, pipeAsync, toAsyncIterable } from '@cspell/cspell-pipe';
import type { CSpellReporter, CSpellSettings, RunResult } from '@cspell/cspell-types';
import { toFileDirURL } from '@cspell/url';
import type { CheckTextInfo, FeatureFlags, SuggestionsForWordResult, TraceWordResult } from 'cspell-lib';
import {
    checkTextDocument,
    extractImportErrors,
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
import { readConfig } from './util/configFileHelper.js';
import { CheckFailed } from './util/errors.js';
import { fileInfoToDocument, readFileInfo } from './util/fileHelper.js';
import { readStdin } from './util/stdin.js';
import { getTimeMeasurer } from './util/timer.js';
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
    const useOptions = { ...options, ...unknownWordsConfig };
    // `CSPELL_ROOT` stays out of `options.root`: only `--root` sets `CSPELL_GLOB_ROOT`.
    const root = options.root || getEnvironmentVariable(environmentKeys.CSPELL_ROOT);
    const rootOption = root ? { root } : undefined;

    const reporterOptions: CSpellReporterConfiguration = { ...useOptions, ...rootOption, console };
    const cfg = await createLintRequest(
        fileGlobs,
        useOptions,
        finalizeReporter(reporter) ?? getReporter({ ...useOptions, ...rootOption, fileGlobs }, reporterOptions),
        root,
    );
    return runLint(cfg);
}

export async function* trace(words: string[], options: TraceOptions): AsyncIterableIterator<TraceWordResult> {
    options = fixLegacy(options);
    const iWords = options.stdin ? toAsyncIterable(words, readStdin()) : words;
    const { languageId, locale, allowCompoundWords, ignoreCase } = options;
    const configFile = await readConfig(options.config, undefined);
    const loadDefault = options.defaultConfiguration ?? configFile.config.loadDefaultConfiguration ?? true;
    const additionalSettings: CSpellSettings = {};
    if (options.dictionary) {
        additionalSettings.dictionaries = options.dictionary;
    }

    const config = mergeSettings(
        await getDefaultSettings(loadDefault),
        await getGlobalSettingsAsync(),
        configFile.config,
        additionalSettings,
    );
    yield* traceWordsAsync(iWords, config, util.clean({ languageId, locale, ignoreCase, allowCompoundWords }));
}

export type CheckTextResult = CheckTextInfo;

export async function checkText(filename: string, options: BaseOptions & LegacyOptions): Promise<CheckTextResult> {
    options = fixLegacy(options);
    const fileInfo = await readFileInfo(filename);
    const { locale, languageId, validateDirectives } = options;
    const doc = fileInfoToDocument(fileInfo, languageId, locale);
    const settingsFromCommandLine = util.clean({
        languageId,
        language: locale,
        loadDefaultConfiguration: options.defaultConfiguration,
    });
    // Find the config the way `lint` does, from the current folder.
    const configInfo = await readConfig(options.config, process.cwd());
    const settings = mergeSettings(configInfo.config, settingsFromCommandLine);
    const { stopConfigSearchAt } = configInfo;
    const envRoot = getEnvironmentVariable(environmentKeys.CSPELL_ROOT);
    const root = envRoot ? toFileDirURL(envRoot) : undefined;
    return checkTextDocument(doc, util.clean({ validateDirectives, stopConfigSearchAt, root }), settings);
}

/**
 * Report an error for each named configuration file that cannot be read.
 * The commands that do not use a reporter use this to fail on an unreadable `--config`.
 * @param configFile - the configuration files given on the command line.
 * @throws `CheckFailed` if any of the configuration files cannot be read.
 */
export async function reportConfigErrors(configFile: BaseOptions['config']): Promise<void> {
    if (configFile === undefined || (Array.isArray(configFile) && configFile.length === 0)) return;
    const { config } = await readConfig(configFile, undefined);
    const errors = extractImportErrors(config);
    if (!errors.length) return;
    errors.forEach((ref) => console.error('Configuration', ref.error.toString()));
    throw new CheckFailed('Configuration Error', 1);
}

export async function* suggestions(
    words: string[],
    options: SuggestionOptions,
): AsyncIterable<TimedSuggestionsForWordResult> {
    options = fixLegacy(options);
    const configFile = await readConfig(options.config, undefined);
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
            suggestionsForWords(iWords, util.clean({ ...options }), configFile.config),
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
