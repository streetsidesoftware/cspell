import type { SuggestionCollector, SuggestionResult } from 'cspell-trie-lib';
import { CASE_INSENSITIVE_PREFIX, CompoundWordsMethod } from 'cspell-trie-lib';

import { isDefined, sourceUrl } from '../util/util.js';
import * as Defaults from './defaults.js';
import type {
    FindResult,
    HasOptionsRO,
    PreferredSuggestion,
    SearchOptionsRO,
    SpellingDictionary,
    SpellingDictionaryOptionsRO,
} from './SpellingDictionary.js';
import { defaultNumSuggestions, hasOptionToSearchOption, suggestionCollector } from './SpellingDictionaryMethods.js';
import type { SuggestOptionsRO } from './SuggestOptions.js';

export interface SpellingDictionaryCollection extends SpellingDictionary {
    readonly type: 'SpellingDictionaryCollection';
    readonly dictionaries: readonly SpellingDictionary[];
    getErrors(): Error[];
}

interface SuggestionResultWithLocale extends SuggestionResult {
    /** The locale of the dictionary that supplied the suggestion, if it has one. */
    dictionaryLocale?: string | undefined;
}

interface PreferredSuggestionWithLocale extends PreferredSuggestion {
    /** The locale of the first dictionary to supply the preferred suggestion, if it has one. */
    dictionaryLocale?: string | undefined;
}

class SpellingDictionaryCollectionImpl implements SpellingDictionaryCollection {
    readonly options: SpellingDictionaryOptionsRO = { weightMap: undefined };
    readonly mapWord = undefined;
    readonly type = 'SpellingDictionaryCollection';
    readonly dictionaries: readonly SpellingDictionary[];
    readonly source: string;
    readonly url: URL | undefined;
    readonly isDictionaryCaseSensitive: boolean;
    readonly containsNoSuggestWords: boolean;

    constructor(
        dictionaries: readonly SpellingDictionary[],
        readonly name: string,
        source?: string | URL,
    ) {
        this.dictionaries = [...dictionaries].sort((a, b) => b.size - a.size);
        this.source = source?.toString() || this.dictionaries.map((d) => d.name).join(', ');
        this.url = sourceUrl(source);
        this.isDictionaryCaseSensitive = this.dictionaries.reduce((a, b) => a || b.isDictionaryCaseSensitive, false);
        this.containsNoSuggestWords = this.dictionaries.reduce((a, b) => a || b.containsNoSuggestWords, false);
    }

    public has(word: string, hasOptions?: HasOptionsRO): boolean {
        const options = hasOptionToSearchOption(hasOptions);
        return !!isWordInAnyDictionary(this.dictionaries, word, options) && !this.isForbidden(word);
    }

    public find(word: string, hasOptions?: HasOptionsRO): FindResult | undefined {
        const options = hasOptionToSearchOption(hasOptions);
        return findInAnyDictionary(this.dictionaries, word, options);
    }

    public isNoSuggestWord(word: string, options?: HasOptionsRO): boolean {
        return this._isNoSuggestWord(word, options);
    }

    public isForbidden(word: string, ignoreCaseAndAccents?: boolean): boolean {
        const ignoreCase = ignoreCaseAndAccents ?? Defaults.isForbiddenIgnoreCaseAndAccents;
        return !!this._isForbiddenInDict(word, ignoreCase) && !this.isNoSuggestWord(word, { ignoreCase });
    }

    public suggest(word: string, suggestOptions: SuggestOptionsRO = {}): SuggestionResult[] {
        return this._suggest(word, suggestOptions);
    }

    public suggestWithLocale(word: string, suggestOptions: SuggestOptionsRO): SuggestionResultWithLocale[] {
        return this._suggest(word, suggestOptions, true);
    }

    private _suggest(
        word: string,
        suggestOptions: SuggestOptionsRO,
        includeDictionaryLocale = false,
    ): SuggestionResultWithLocale[] {
        const { numSuggestions = defaultNumSuggestions, numChanges, ignoreCase, includeTies, timeout } = suggestOptions;
        const prefixNoCase = CASE_INSENSITIVE_PREFIX;
        const filter = (word: string, _cost: number) => {
            return (
                (ignoreCase || word[0] !== prefixNoCase) &&
                !this.isForbidden(word) &&
                !this.isNoSuggestWord(word, suggestOptions)
            );
        };
        const collectorOptions = {
            numSuggestions,
            filter,
            changeLimit: numChanges,
            includeTies,
            ignoreCase,
            timeout,
        };
        if (!includeDictionaryLocale) {
            const collector = suggestionCollector(word, collectorOptions);
            this.genSuggestions(collector, suggestOptions);
            return collector.suggestions;
        }

        let locale: string | undefined;
        const locales = new Map<string, string>();
        const collector = suggestionCollector(word, collectorOptions, (word) => {
            if (locale) {
                locales.set(word, locale);
            } else {
                locales.delete(word);
            }
        });
        this.genSuggestions(collector, suggestOptions, (dict) => {
            locale = dict.options.locale;
        });
        return collector.suggestions.map((result) => {
            const dictionaryLocale = locales.get(result.compoundWord ?? result.word);
            return dictionaryLocale ? { ...result, dictionaryLocale } : result;
        });
    }

    public get size(): number {
        return this.dictionaries.reduce((a, b) => a + b.size, 0);
    }

    public getPreferredSuggestions(word: string, includeDictionaryLocale = false): PreferredSuggestionWithLocale[] {
        const sugs = this.dictionaries
            .flatMap((dict) =>
                includeDictionaryLocale
                    ? getPreferredSuggestionsWithLocale(dict, word)
                    : dict.getPreferredSuggestions?.(word),
            )
            .filter(isDefined);
        if (sugs.length <= 1) return sugs;
        const unique = new Set<string>();
        return sugs.filter((sug) => {
            if (unique.has(sug.word)) return false;
            unique.add(sug.word);
            return true;
        });
    }

    public genSuggestions(
        collector: SuggestionCollector,
        suggestOptions: SuggestOptionsRO,
        onDictionary?: (dict: SpellingDictionary) => void,
    ): void {
        const _suggestOptions = { ...suggestOptions };
        const { compoundMethod = CompoundWordsMethod.SEPARATE_WORDS } = suggestOptions;
        _suggestOptions.compoundMethod = this.options.useCompounds ? CompoundWordsMethod.JOIN_WORDS : compoundMethod;
        for (const dict of this.dictionaries) {
            if (onDictionary && dict instanceof SpellingDictionaryCollectionImpl) {
                dict.genSuggestions(collector, _suggestOptions, onDictionary);
                continue;
            }
            onDictionary?.(dict);
            dict.genSuggestions(collector, _suggestOptions);
        }
    }

    public getErrors(): Error[] {
        return this.dictionaries.reduce((errors, dict) => [...errors, ...(dict.getErrors?.() || [])], [] as Error[]);
    }

    private _isForbiddenInDict(word: string, ignoreCase: boolean | undefined) {
        return isWordForbiddenInAnyDictionary(this.dictionaries, word, ignoreCase);
    }

    private _isNoSuggestWord = (word: string, options?: HasOptionsRO) => {
        if (!this.containsNoSuggestWords) return false;
        return !!isNoSuggestWordInAnyDictionary(this.dictionaries, word, options || {});
    };
}

export function createCollection(
    dictionaries: readonly SpellingDictionary[],
    name: string,
    source?: string | URL,
): SpellingDictionaryCollection {
    return new SpellingDictionaryCollectionImpl(dictionaries, name, source);
}

/** Collect suggestions and include the locale of the dictionary that supplied the best match for each word. */
export function suggestWithLocale(
    dictionary: SpellingDictionaryCollection,
    word: string,
    options: SuggestOptionsRO = {},
): SuggestionResultWithLocale[] {
    return dictionary instanceof SpellingDictionaryCollectionImpl
        ? dictionary.suggestWithLocale(word, options)
        : dictionary.suggest(word, options);
}

/** Collect preferred suggestions and include the locale of the first dictionary to supply each word. */
export function getPreferredSuggestionsWithLocale(
    dictionary: SpellingDictionary,
    word: string,
): PreferredSuggestionWithLocale[] {
    if (dictionary instanceof SpellingDictionaryCollectionImpl) {
        return dictionary.getPreferredSuggestions(word, true);
    }
    const suggestions = dictionary.getPreferredSuggestions?.(word) ?? [];
    const dictionaryLocale = dictionary.options.locale;
    return dictionaryLocale ? suggestions.map((suggestion) => ({ ...suggestion, dictionaryLocale })) : suggestions;
}

function isWordInAnyDictionary(
    dicts: readonly SpellingDictionary[],
    word: string,
    options: SearchOptionsRO,
): SpellingDictionary | undefined {
    return dicts.find((dict) => dict.has(word, options));
}

function findInAnyDictionary(
    dicts: readonly SpellingDictionary[],
    word: string,
    options: SearchOptionsRO,
): FindResult | undefined {
    const found = dicts.map((dict) => dict.find(word, options)).filter(isDefined);
    if (!found.length) return undefined;
    return found.reduce((a, b) => ({
        found: a.forbidden ? a.found : b.forbidden ? b.found : a.found || b.found,
        forbidden: a.forbidden || b.forbidden,
        noSuggest: a.noSuggest || b.noSuggest,
    }));
}

function isNoSuggestWordInAnyDictionary(
    dicts: readonly SpellingDictionary[],
    word: string,
    options: HasOptionsRO,
): SpellingDictionary | undefined {
    return dicts.find((dict) => dict.isNoSuggestWord(word, options));
}

function isWordForbiddenInAnyDictionary(
    dicts: readonly SpellingDictionary[],
    word: string,
    ignoreCase: boolean | undefined,
): SpellingDictionary | undefined {
    return dicts.find((dict) => dict.isForbidden(word, ignoreCase));
}

export function isSpellingDictionaryCollection(dict: SpellingDictionary): dict is SpellingDictionaryCollection {
    return dict instanceof SpellingDictionaryCollectionImpl;
}

export const __testing__: {
    isWordInAnyDictionary: typeof isWordInAnyDictionary;
    isWordForbiddenInAnyDictionary: typeof isWordForbiddenInAnyDictionary;
} = {
    isWordInAnyDictionary,
    isWordForbiddenInAnyDictionary,
};
