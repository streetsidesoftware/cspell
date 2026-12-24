import assert from 'node:assert';

import type { CSpellSettings, LocaleId } from '@cspell/cspell-types';
import type { FileTypeId } from '@cspell/filetypes';
import { AutoResolveMap } from '@streetsidesoftware/auto-resolve-map';
import type { ICSpellConfigFile } from 'cspell-config-lib';
import { satisfiesCSpellConfigFile } from 'cspell-config-lib';

import type { IConfigLoader } from './Settings/index.js';
import { configLoaderOrDefault, finalizeSettings, mergeSettings } from './Settings/index.js';
import { calcSettingsForLanguageId, normalizeLocaleForIntl } from './Settings/LanguageSettings.js';
import type { SpellingDictionaryCollection, SuggestionResult, SuggestOptions } from './SpellingDictionary/index.js';
import { getDictionaryInternal, refreshDictionaryCache } from './SpellingDictionary/index.js';
import { memoizeLastCall } from './util/memoizeLastCall.js';
import * as util from './util/util.js';

export interface WordSuggestion extends SuggestionResult {
    /**
     * The suggested word adjusted to match the original case.
     */
    wordAdjustedToMatchCase?: string;
}

interface SuggestedWordBase extends WordSuggestion {
    /**
     * dictionary names
     */
    dictionaries: string[];
}

export interface SuggestedWord extends SuggestedWordBase {
    noSuggest: boolean;
    forbidden: boolean;
}

export interface SuggestionsForWordResult {
    word: string;
    suggestions: SuggestedWord[];
}

type FromSuggestOptions = Pick<SuggestOptions, 'numChanges' | 'numSuggestions' | 'includeTies'>;

export interface SuggestionOptions extends FromSuggestOptions {
    /**
     * languageId to use when determining file type.
     */
    languageId?: FileTypeId | FileTypeId[];

    /**
     * Locale to use.
     */
    locale?: LocaleId;

    /**
     * Strict case and accent checking
     * @default true
     */
    strict?: boolean;

    /**
     * List of dictionaries to use. If specified, only that list of dictionaries will be used.
     */
    dictionaries?: string[];

    /**
     * The number of suggestions to make.
     * @default 8
     */
    numSuggestions?: number | undefined;

    /**
     * Max number of changes / edits to the word to get to a suggestion matching suggestion.
     * @default 4
     */
    numChanges?: number | undefined;

    /**
     * If multiple suggestions have the same edit / change "cost", then included them even if
     * it causes more than `numSuggestions` to be returned.
     * @default true
     */
    includeTies?: boolean | undefined;

    /**
     * By default we want to use the default configuration, but there are cases
     * where someone might not want that.
     * @default true
     */
    includeDefaultConfig?: boolean;

    /**
     * The config loader to use.
     *
     * It loads:
     * - the default settings that come with cspell;
     * - the user's global configuration;
     * - the imports of a configuration file.
     *
     * When not set, the default config loader is used.
     */
    configLoader?: IConfigLoader | undefined;
    // allowCompoundWords?: boolean; don't allow for now (maybe never)
}

const emptySuggestionOptions = Object.freeze({});
const emptyCSpellSettings = Object.freeze({});

export async function* suggestionsForWords(
    words: Iterable<string> | AsyncIterable<string>,
    options?: SuggestionOptions,
    settings?: CSpellSettings,
): AsyncIterable<SuggestionsForWordResult> {
    const cspellSettings = satisfiesCSpellConfigFile(settings)
        ? await configLoaderOrDefault(options?.configLoader).mergeConfigFileWithImports(settings, settings.settings)
        : settings;
    for await (const word of words) {
        yield await suggestionsForWord(word, options, cspellSettings);
    }
}

const memoizeSuggestions = memoizeLastCall(cacheSuggestionsForWord);

function cacheSuggestionsForWord(
    options: SuggestOptions,
    settings: CSpellSettings,
): (word: string) => Promise<SuggestionsForWordResult> {
    const cache = new AutoResolveMap<string, Promise<SuggestionsForWordResult>>();
    return (word) => cache.getOrInsertComputed(word, (word) => _suggestionsForWord(word, options, settings));
}

export async function suggestionsForWord(
    word: string,
    options: SuggestionOptions = emptySuggestionOptions,
    settings: CSpellSettings | ICSpellConfigFile = emptyCSpellSettings,
): Promise<SuggestionsForWordResult> {
    const cspellSettings = satisfiesCSpellConfigFile(settings)
        ? await configLoaderOrDefault(options.configLoader).mergeConfigFileWithImports(settings, settings.settings)
        : settings;
    return memoizeSuggestions(options, cspellSettings)(word);
}

async function _suggestionsForWord(
    word: string,
    options: SuggestionOptions,
    settings: CSpellSettings,
): Promise<SuggestionsForWordResult> {
    const { languageId, locale: language, includeDefaultConfig = true, dictionaries } = options;

    async function determineDictionaries(config: CSpellSettings): Promise<{
        dictionaryCollection: SpellingDictionaryCollection;
        allDictionaryCollection: SpellingDictionaryCollection;
    }> {
        const withLocale = mergeSettings(
            config,
            util.clean({
                language: language || config.language,
                // dictionaries: dictionaries?.length ? dictionaries : config.dictionaries,
            }),
        );
        const withLanguageId = calcSettingsForLanguageId(
            withLocale,
            languageId ?? withLocale.languageId ?? 'plaintext',
        );
        const settings = finalizeSettings(withLanguageId);
        settings.dictionaries = dictionaries?.length ? dictionaries : settings.dictionaries || [];
        validateDictionaries(settings, dictionaries);
        const dictionaryCollection = await getDictionaryInternal(settings);
        settings.dictionaries = settings.dictionaryDefinitions?.map((def) => def.name) || [];
        const allDictionaryCollection = await getDictionaryInternal(settings);
        return {
            dictionaryCollection,
            allDictionaryCollection,
        };
    }

    await refreshDictionaryCache();

    const configLoader = configLoaderOrDefault(options.configLoader);
    const config = includeDefaultConfig
        ? mergeSettings(
              await configLoader.getDefaultSettings(settings.loadDefaultConfiguration ?? true),
              await configLoader.getGlobalSettingsAsync(),
              settings,
          )
        : settings;
    const { dictionaryCollection, allDictionaryCollection } = await determineDictionaries(config);

    return _suggestionsForWordAsync(word, options, settings, dictionaryCollection, allDictionaryCollection);
}

async function _suggestionsForWordAsync(
    word: string,
    options: SuggestionOptions,
    settings: CSpellSettings,
    dictionaryCollection: SpellingDictionaryCollection,
    allDictionaryCollection?: SpellingDictionaryCollection,
): Promise<SuggestionsForWordResult> {
    const extendsDictionaryCollection = allDictionaryCollection || dictionaryCollection;
    const {
        locale: language,
        strict = true,
        numChanges = 4,
        numSuggestions = 8,
        includeTies = true,
        includeDefaultConfig = true,
    } = options;
    const ignoreCase = !strict;

    const configLoader = configLoaderOrDefault(options.configLoader);
    const config = includeDefaultConfig
        ? mergeSettings(
              await configLoader.getDefaultSettings(settings.loadDefaultConfiguration ?? true),
              await configLoader.getGlobalSettingsAsync(),
              settings,
          )
        : settings;
    const opts: SuggestOptions = { ignoreCase, numChanges, numSuggestions, includeTies };
    const suggestionsByDictionary = dictionaryCollection.dictionaries.flatMap((dict) =>
        dict.suggest(word, opts).map((r) => ({ ...r, dictName: dict.name, dictionaryLocale: dict.options.locale })),
    );
    const locale = normalizeLocaleForIntl(language || config.language || undefined);
    const collator = Intl.Collator(locale);
    const combined = limitResults(
        combine(suggestionsByDictionary.sort((a, b) => a.cost - b.cost || collator.compare(a.word, b.word))),
        numSuggestions,
        includeTies,
    );
    const sugsAdjusted = calcSuggestionAdjustedToToMatchCase(
        word,
        combined,
        locale,
        ignoreCase,
        extendsDictionaryCollection,
    );
    const allSugs = sugsAdjusted.map(({ dictionaryLocale: _dictionaryLocale, ...sug }) => {
        const found = extendsDictionaryCollection.find(sug.word);
        return {
            ...sug,
            forbidden: found?.forbidden || false,
            noSuggest: found?.noSuggest || false,
        };
    });

    return {
        word,
        suggestions: limitResults(allSugs, numSuggestions, includeTies),
    };
}

interface SuggestionResultWithDictionaryName extends SuggestionResult {
    dictName: string;
    dictionaryLocale: string | undefined;
}

interface CombinedSuggestion extends SuggestedWordBase {
    dictionaryLocale: string | undefined;
}

function combine(suggestions: SuggestionResultWithDictionaryName[]): CombinedSuggestion[] {
    const words: Map<string, CombinedSuggestion> = new Map();

    for (const sug of suggestions) {
        const { word, cost, dictName, ...rest } = sug;
        // The results are sorted by cost, so keep the locale of the first result for each word.
        const f = words.get(word) || { word, cost, ...rest, dictionaries: [] };
        f.cost = Math.min(f.cost, cost);
        f.dictionaries.push(dictName);
        f.dictionaries.sort();
        words.set(word, f);
    }

    return [...words.values()];
}

export function calcSuggestionAdjustedToToMatchCase<
    T extends SuggestionResult & { dictionaryLocale?: string | undefined },
>(
    originalWord: string,
    sugs: T[],
    locale: string | string[] | undefined,
    ignoreCase: boolean,
    dict: SpellingDictionaryCollection,
): (T & WordSuggestion)[] {
    locale = normalizeLocaleForIntl(locale);
    const knownSugs = new Set(sugs.map((sug) => sug.word));
    const matchStyle = { ...analyzeCase(originalWord), ignoreCase };
    /* Add adjusted words */
    return sugs.map((sug) => {
        const alt = matchCase(sug.word, !!sug.isPreferred, matchStyle, sug.dictionaryLocale ?? locale);
        if (alt === sug.word || knownSugs.has(alt)) return sug;

        const found = dict.find(alt);
        if (!found || !found.forbidden || !found.noSuggest) {
            knownSugs.add(alt);
            return { ...sug, wordAdjustedToMatchCase: alt };
        }

        return sug;
    });
}

function limitResults<T extends WordSuggestion>(suggestions: T[], numSuggestions: number, includeTies: boolean): T[] {
    let cost = suggestions[0]?.cost;
    let i = 0;
    for (; i < suggestions.length; ++i) {
        if (i >= numSuggestions && (!includeTies || suggestions[i].cost > cost)) {
            break;
        }
        cost = suggestions[i].cost;
    }
    return suggestions.slice(0, i);
}

function validateDictionaries(settings: CSpellSettings, dictionaries: string[] | undefined) {
    if (!dictionaries?.length) return;

    const knownDicts = new Set(settings.dictionaryDefinitions?.map((def) => def.name) || []);

    for (const dict of dictionaries) {
        if (!knownDicts.has(dict)) {
            throw new SuggestionError(`Unknown dictionary: "${dict}"`, 'E_dictionary_unknown');
        }
    }
}

function matchCase(
    word: string,
    isPreferred: boolean,
    style: CaseStyle,
    locale: string | string[] | undefined,
): string {
    if (style.isMixedCaps) {
        /**
         * Do not try matching mixed caps.
         */
        return word;
    }
    if (hasCaps(word)) {
        if (style.isAllCaps) return word.toLocaleUpperCase(locale);
        if (!style.ignoreCase || style.hasCaps || isPreferred) return word;
        if (isTitleCase(word) || isAllCaps(word)) return word.toLocaleLowerCase(locale);
        return word;
    }
    if (!style.hasCaps) return word;
    if (style.isAllCaps) return word.toLocaleUpperCase(locale);
    assert(style.isTitleCase);
    return word.replace(/^\p{L}/u, (firstLetter) => firstLetter.toLocaleUpperCase(locale));
}

interface CaseStyle extends AnalyzeCaseResult {
    ignoreCase: boolean;
}

interface AnalyzeCaseResult {
    isAllCaps: boolean;
    hasCaps: boolean;
    isMixedCaps: boolean;
    isTitleCase: boolean;
}

const regExpHasCaps = /\p{Lu}/u;
const regExpIsAllCaps = /^[\P{L}\p{Lu}]+$/u;
const regExpIsTitleCase = /^\p{Lu}[\P{L}\p{Ll}]+$/u;

function analyzeCase(word: string): AnalyzeCaseResult {
    const hasCaps = regExpHasCaps.test(word);
    const isAllCaps = hasCaps && regExpIsAllCaps.test(word);
    const isTitleCase = hasCaps && !isAllCaps && regExpIsTitleCase.test(word);
    const isMixedCaps = hasCaps && !isAllCaps && !isTitleCase;

    return { hasCaps, isAllCaps, isMixedCaps, isTitleCase };
}

function hasCaps(word: string): boolean {
    return regExpHasCaps.test(word);
}

function isTitleCase(word: string): boolean {
    return regExpIsTitleCase.test(word);
}

function isAllCaps(word: string): boolean {
    return regExpIsAllCaps.test(word);
}

export class SuggestionError extends Error {
    constructor(
        message: string,
        readonly code: string,
    ) {
        super(message);
    }
}
