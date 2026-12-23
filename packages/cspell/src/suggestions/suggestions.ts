import { opMap, opTap, pipeAsync, toAsyncIterable } from '@cspell/cspell-pipe';
import type { SuggestionsForWordResult } from 'cspell-lib';
import { SuggestionError, suggestionsForWords } from 'cspell-lib';

import { console } from '../console.js';
import type { SuggestionOptions } from '../options.js';
import { fixLegacy } from '../options.js';
import { simpleRepl } from '../repl/index.js';
import { createDefaultRequestContext, createRequestConfigLoader } from '../request/index.js';
import { readStdin } from '../util/stdin.js';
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
    using configLoader = createRequestConfigLoader(createDefaultRequestContext());
    const configInfo = await configLoader.loadConfigOrThrow(options.config);
    const loadingOptions = configLoader.getConfigLoadingOptions(configInfo);
    const suggestionOptions = util.clean({ ...options, configLoader: loadingOptions.configLoader });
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
        const results = pipeAsync(suggestionsForWords(iWords, suggestionOptions, configInfo.config), opMap(mapEnd));
        yield* results;
    } catch (e) {
        if (!(e instanceof SuggestionError)) throw e;
        console.error(e.message);
        process.exitCode = 1;
    }
}
