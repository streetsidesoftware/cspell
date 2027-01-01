import { opMap, opTap, pipeAsync, toAsyncIterable } from '@cspell/cspell-pipe';
import type { SuggestionsForWordResult } from 'cspell-lib';
import { SuggestionError, suggestionsForWords } from 'cspell-lib';

import { console } from '../console.js';
import { readStdin } from '../files/index.js';
import type { SuggestionOptions } from '../options.js';
import { fixLegacy } from '../options.js';
import { simpleRepl } from '../repl/index.js';
import { determineInitialConfig } from '../request/index.js';
import { getTimeMeasurer } from '../util/timer.js';
import * as util from '../util/util.js';

export interface TimedSuggestionsForWordResult extends SuggestionsForWordResult {
    elapsedTimeMs?: number;
}

export async function* suggestions(
    words: string[],
    options: SuggestionOptions,
): AsyncIterable<TimedSuggestionsForWordResult> {
    options = fixLegacy(options);
    using initial = await determineInitialConfig(options);
    const loadingOptions = initial.configLoader.getConfigLoadingOptions(initial);
    // The locale and the language ID are already in the config.
    const suggestionOptions = util.clean({
        strict: options.strict,
        dictionaries: options.dictionaries,
        numSuggestions: options.numSuggestions,
        numChanges: options.numChanges,
        includeTies: options.includeTies,
        configLoader: loadingOptions.configLoader,
    });
    let timer: undefined | (() => number);
    function tapStart() {
        timer = getTimeMeasurer();
    }
    function mapEnd(v: SuggestionsForWordResult): TimedSuggestionsForWordResult {
        const elapsedTimeMs = timer?.();
        return elapsedTimeMs ? { ...v, elapsedTimeMs } : v;
    }
    const iWords = pipeAsync(toAsyncIterable(words, readMoreWords(options)), opTap(tapStart));
    try {
        const results = pipeAsync(suggestionsForWords(iWords, suggestionOptions, initial.config), opMap(mapEnd));
        yield* results;
    } catch (e) {
        if (!(e instanceof SuggestionError)) throw e;
        console.error('%s', e.message);
        process.exitCode = 1;
    }
}

function readMoreWords(options: SuggestionOptions): Iterable<string> | AsyncIterable<string> {
    if (options.repl) return simpleRepl();
    if (options.useStdin) return readStdin();
    return [];
}
