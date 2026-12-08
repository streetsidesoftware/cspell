import type { CSpellSettings, DictionaryId, LocaleId } from '@cspell/cspell-types';
import type { FileTypeId } from '@cspell/filetypes';
import type { ICSpellConfigFile } from 'cspell-config-lib';
import { satisfiesCSpellConfigFile } from 'cspell-config-lib';
import { genSequence } from 'gensequence';

import { toInternalSettings } from './Settings/CSpellSettingsServer.js';
import type { CSpellSettingsInternal, DictionaryReferenceCollection } from './Settings/index.js';
import {
    createDictionaryReferenceCollection,
    finalizeSettings,
    isDictionaryFileDefinitionInternal,
    mergeSettings,
    resolveConfigFileImports,
    writtenDictionarySource,
} from './Settings/index.js';
import { calcSettingsForLanguageId } from './Settings/LanguageSettings.js';
import type { SpellingDictionaryCollection } from './SpellingDictionary/index.js';
import { getDictionaryInternal, refreshDictionaryCache } from './SpellingDictionary/index.js';
import type { DictionaryTraceResult, WordSplits } from './textValidation/traceWord.js';
import { traceWord } from './textValidation/traceWord.js';
import { toFilePathOrHref } from './util/url.js';
import * as util from './util/util.js';
import { writtenPathToShow } from './util/writtenPath.js';

export interface TraceResult extends DictionaryTraceResult {
    /** True if the dictionary is currently active. */
    dictActive: boolean;
    /** True if the dictionary is blocked from use. */
    dictBlocked: boolean;
}

export interface TraceOptions {
    languageId?: FileTypeId | FileTypeId[];
    locale?: LocaleId;
    ignoreCase?: boolean;
    allowCompoundWords?: boolean;
    compoundSeparator?: string | undefined;
}

export interface TraceWordResult extends Array<TraceResult> {
    splits: readonly WordSplits[];
}

export async function traceWords(
    words: string[],
    settings: CSpellSettings | ICSpellConfigFile,
    options: TraceOptions | undefined,
): Promise<TraceResult[]> {
    const results = await util.asyncIterableToArray(traceWordsAsync(words, settings, options));

    const s = genSequence(results)
        .concatMap((p) => p)
        .toArray();

    return s;
}

export async function* traceWordsAsync(
    words: Iterable<string> | AsyncIterable<string>,
    settingsOrConfig: CSpellSettings | ICSpellConfigFile,
    options: TraceOptions | undefined,
): AsyncIterableIterator<TraceWordResult> {
    const { languageId, locale: language, ignoreCase = true, allowCompoundWords, compoundSeparator } = options || {};

    const settings = satisfiesCSpellConfigFile(settingsOrConfig)
        ? await resolveConfigFileImports(settingsOrConfig)
        : settingsOrConfig;

    async function finalize(config: CSpellSettings): Promise<{
        activeDictionaries: DictionaryId[];
        dictionaryReferenceCollection: DictionaryReferenceCollection;
        config: CSpellSettingsInternal;
        dicts: SpellingDictionaryCollection;
    }> {
        const withLocale = mergeSettings(
            config,
            util.clean({
                language: language || config.language,
                allowCompoundWords: allowCompoundWords ?? config.allowCompoundWords,
            }),
        );
        const withLanguageId = calcSettingsForLanguageId(
            withLocale,
            languageId ?? withLocale.languageId ?? 'plaintext',
        );
        const settings = finalizeSettings(withLanguageId);
        const rawDictionaryRefs = [
            ...(settings.dictionaries || []),
            ...(settings.dictionaryDefinitions || []).map((d) => d.name),
        ];
        const dictionaryReferenceCollection = createDictionaryReferenceCollection(rawDictionaryRefs);
        const dictionaries = [...dictionaryReferenceCollection.enabled(), ...dictionaryReferenceCollection.blocked()];
        const dictSettings = toInternalSettings({ ...settings, dictionaries });
        const dictBase = await getDictionaryInternal(settings);
        const dicts = await getDictionaryInternal(dictSettings);
        const activeDictionaries = dictBase.dictionaries.map((d) => d.name);
        return {
            activeDictionaries,
            dictionaryReferenceCollection,
            config: settings,
            dicts,
        };
    }

    await refreshDictionaryCache();
    const { activeDictionaries, config, dicts, dictionaryReferenceCollection } = await finalize(settings);
    const setOfActiveDicts = new Set(activeDictionaries);
    const setOfExcludedDicts = new Set(dictionaryReferenceCollection.blocked());

    const defsByName = new Map((config.dictionaryDefinitions || []).map((def) => [def.name, def]));
    const shownSources = new Map<string, Promise<string>>();

    async function processWord(word: string): Promise<TraceWordResult> {
        const results = traceWord(word, dicts, { ...config, ignoreCase, compoundSeparator });

        const r = await Promise.all(
            results.map(async (r) => ({
                ...r,
                dictActive: setOfActiveDicts.has(r.dictName),
                dictBlocked: setOfExcludedDicts.has(r.dictName),
                dictSource: await dictSourceToShow(r.dictName, r.dictSource),
                configSource: r.configSource || config.name || '',
                splits: results.splits,
            })),
        );

        const tr = new CTraceResult(...r);
        results.splits && tr.splits.push(...results.splits);

        return tr;
    }

    for await (const word of words) {
        yield await processWord(word);
    }

    function dictSourceToShow(name: string, source: string): string | Promise<string> {
        const def = defsByName.get(name);
        const written = def && isDictionaryFileDefinitionInternal(def) ? writtenDictionarySource(def) : undefined;
        if (!written) return toFilePathOrHref(source);
        let shown = shownSources.get(name);
        if (!shown) {
            shown = writtenPathToShow(source, written);
            shownSources.set(name, shown);
        }
        return shown;
    }
}

class CTraceResult extends Array<TraceResult> implements TraceWordResult {
    splits: WordSplits[] = [];
    constructor(...items: TraceResult[]) {
        super(...items);
    }
}
