import { AutoResolveWeakMap } from '@streetsidesoftware/auto-resolve-map';

import { isDefined } from '../util/util.js';
import { createSpellingDictionary } from './createSpellingDictionary.js';
import { createFlagWordsDictionary } from './FlagWordsDictionary.js';
import { createIgnoreWordsDictionary } from './IgnoreWordsDictionary.js';
import type { DictionaryDefinitionInline, SpellingDictionary } from './SpellingDictionary.js';
import { createCollection } from './SpellingDictionaryCollection.js';
import { createSuggestDictionary } from './SuggestDictionary.js';

const cache = new AutoResolveWeakMap<DictionaryDefinitionInline, SpellingDictionary>();

export function createInlineSpellingDictionary(
    inlineDict: DictionaryDefinitionInline,
    source: string | URL,
): SpellingDictionary {
    return cache.getOrInsertComputed(inlineDict, () => {
        const { words, flagWords, ignoreWords, suggestWords, name, supportNonStrictSearches } = inlineDict;
        const options = { supportNonStrictSearches };

        const dictSources = [
            words && createSpellingDictionary(words, name + '-words', source, inlineDict),
            flagWords && createFlagWordsDictionary(flagWords, name + '-flag-words', source),
            ignoreWords && createIgnoreWordsDictionary(ignoreWords, name + '-ignore-words', source, options),
            suggestWords && createSuggestDictionary(suggestWords, name + '-suggest', source),
        ].filter(isDefined);

        return createCollection(dictSources, name, source);
    });
}
