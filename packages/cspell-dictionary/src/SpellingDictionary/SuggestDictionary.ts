import { pipe } from '@cspell/cspell-pipe/sync';
import { AutoResolveWeakMap } from '@streetsidesoftware/auto-resolve-map';
import type { CompoundWordsMethod, SuggestionCollector, SuggestionResult } from 'cspell-trie-lib';
import { decodeTrie } from 'cspell-trie-lib';

import { mapperRemoveCaseAndAccents } from '../util/textMappers.js';
import { sourceUrl } from '../util/util.js';
import * as defaults from './defaults.js';
import type {
    FindResult,
    HasOptions,
    IgnoreCaseOption,
    SearchOptions,
    SpellingDictionaryOptions,
    SuggestDictionary,
} from './SpellingDictionary.js';
import type { SuggestOptions } from './SuggestOptions.js';
import type { TypoEntry, TyposDef } from './Typos/index.js';
import { processEntriesToTyposDef } from './Typos/index.js';
import { extractAllSuggestions } from './Typos/util.js';

export interface PreferredSuggestionResult extends SuggestionResult {
    isPreferred: true;
}

class SuggestDictionaryImpl implements SuggestDictionary {
    readonly containsNoSuggestWords: boolean = false;
    readonly options: SpellingDictionaryOptions = {};
    readonly type = 'suggest';
    readonly size: number;
    readonly mapWord = undefined;
    /**
     * Note: ignoreWordsLower is only suggestions with the case and accents removed.
     * The logic is that if someone explicity ignored an upper case version, it does not
     * mean that the lower case version is ok.
     */
    private suggestions: Set<string>;
    private suggestionsLower: Set<string>;
    readonly source: string;
    readonly url: URL | undefined;
    constructor(
        readonly name: string,
        source: string | URL,
        readonly typosDef: TyposDef,
    ) {
        this.source = source.toString();
        this.url = sourceUrl(source);
        this.size = Object.keys(typosDef).length;
        this.suggestions = extractAllSuggestions(typosDef);
        this.suggestionsLower = new Set(pipe(this.suggestions, mapperRemoveCaseAndAccents));
    }

    /**
     * A Forbidden word list does not "have" valid words.
     * Therefore it always returns false.
     * @param _word - the word
     * @param _options - options
     * @returns always false
     */
    has(_word: string, _options?: HasOptions): boolean {
        return false;
    }

    /** A more detailed search for a word, might take longer than `has` */
    find(_word: string, _options?: SearchOptions): FindResult | undefined {
        return undefined;
    }

    isForbidden(_word: string, _ignoreCaseAndAccents?: IgnoreCaseOption): boolean {
        return false;
    }

    isNoSuggestWord(_word: string, _options: HasOptions): boolean {
        return false;
    }

    /**
     * Determine if the word can appear in a list of suggestions.
     * @param word - word
     * @param ignoreCaseAndAccents - ignore case.
     * @returns true if a word is suggested, otherwise false.
     */
    isSuggestedWord(
        word: string,
        ignoreCaseAndAccents: IgnoreCaseOption = defaults.isForbiddenIgnoreCaseAndAccents,
    ): boolean {
        if (this.suggestions.has(word)) return true;
        if (!ignoreCaseAndAccents) return false;
        const lcWord = word.toLowerCase();
        return this.suggestions.has(lcWord) || this.suggestionsLower.has(lcWord);
    }

    suggest(
        word: string,
        numSuggestions?: number,
        compoundMethod?: CompoundWordsMethod,
        numChanges?: number,
        ignoreCase?: boolean,
    ): SuggestionResult[];
    suggest(word: string, suggestOptions: SuggestOptions): SuggestionResult[];
    public suggest(word: string): SuggestionResult[] {
        return this.getPreferredSuggestions(word);
    }

    private _suggest(word: string): PreferredSuggestionResult[] | undefined {
        if (!(word in this.typosDef)) return undefined;
        const sug = this.typosDef[word];
        const isPreferred = true;
        if (!sug) return [];
        if (typeof sug === 'string') {
            return [
                {
                    word: sug,
                    cost: 1,
                    isPreferred,
                },
            ];
        }
        return sug.map((word, index) => ({ word, cost: index + 1, isPreferred }));
    }

    getPreferredSuggestions(word: string): PreferredSuggestionResult[] {
        return this._suggest(word) || this._suggest(word.toLowerCase()) || [];
    }

    genSuggestions(collector: SuggestionCollector): void {
        const sugs = this.suggest(collector.word);
        sugs.forEach((result) => collector.add(result));
    }

    readonly isDictionaryCaseSensitive: boolean = true;
    getErrors?(): Error[] {
        return [];
    }
}

const createCache = new AutoResolveWeakMap<string[] | TyposDef | Iterable<TypoEntry>, SuggestDictionary>();

/**
 * Create a dictionary where all words are to be forbidden.
 * @param entries - list of Typos Entries
 * @param name - name of dictionary
 * @param source - the dictionary's source: text, or the URL of the file it was created from.
 * @returns
 */
export function createSuggestDictionary(
    entries: readonly string[] | TyposDef | Iterable<TypoEntry>,
    name: string,
    source: string | URL,
): SuggestDictionary {
    return createCache.getOrInsertComputed(entries, () => {
        const def = processEntriesToTyposDef(entries);
        return new SuggestDictionaryImpl(name, source, def);
    });
}

/**
 * Create a suggestion dictionary from the contents of a trie file.
 * @param data - contents of a trie file.
 * @param name - name of dictionary
 * @param source - the dictionary's source: text, or the URL of the file it was created from.
 * @returns SuggestDictionary
 */
export function createSuggestDictionaryFromTrieFile(
    data: string | Uint8Array<ArrayBuffer>,
    name: string,
    source: string | URL,
): SuggestDictionary {
    const trie = decodeTrie(data);
    return createSuggestDictionary([...trie.words()], name, source);
}
