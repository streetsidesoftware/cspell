import type {
    CSpellSettingsWithSourceTrace,
    DictionaryDefinition,
    DictionaryDefinitionInline,
} from '@cspell/cspell-types';
import type { DictionaryDefinitionInfo } from 'cspell-lib';
import {
    combineTextAndLanguageSettings,
    createDictionaryReferenceCollection,
    getDefaultSettings,
    getDictionaryDefinitionInfo,
    mergeSettings,
} from 'cspell-lib';

import type { DictionariesOptions } from '../options.js';
import { createDefaultRequestContext, createRequestConfigLoader, loadConfigOrThrow } from '../request/index.js';

export interface ListDictionariesResult {
    /**
     * The name of the dictionary.
     */
    name: string;
    /**
     * The description of the dictionary.
     */
    description?: string | undefined;
    /**
     * The path to the dictionary file.
     */
    path?: string | undefined;
    /**
     * How to show the location of the dictionary file:
     * - a URL, without its user name, password, query or fragment;
     * - text to show as it is, such as a path that can't be used.
     */
    displayPath?: URL | string | undefined;
    /**
     * True if the dictionary is enabled.
     */
    enabled: boolean;
    /**
     * True if the dictionary is blocked.
     */
    blocked: boolean;
    /**
     * The inline dictionaries supported by the dictionary.
     */
    inline?: string[] | undefined;
    /**
     * the languages locales supported by the dictionary.
     */
    locales?: string[] | undefined;
    /**
     * The file types supported by the dictionary.
     */
    fileTypes?: string[] | undefined;
}

interface InlineDictionaries {
    [name: string]: ListDictionariesResult;
}

const inlineDictionaries = {
    '[words]': {
        name: '[words]',
        description: 'List of words to be included in the spell check.',
        enabled: true,
        blocked: false,
    },
    '[flagWords]': {
        name: '[flagWords]',
        description: 'List of words to be flagged as incorrect.',
        enabled: true,
        blocked: false,
    },
    '[ignoreWords]': {
        name: '[ignoreWords]',
        description: 'List of words to be ignored in the spell check.',
        enabled: true,
        blocked: false,
    },
    '[suggestWords]': {
        name: '[suggestWords]',
        description: 'List of spelling suggestions for words.',
        enabled: true,
        blocked: false,
    },
} as const satisfies InlineDictionaries;

interface DictionaryLocalesAndFileTypes {
    locales: Set<string>;
    fileTypes: Set<string>;
}

function splitList(list: string | string[] | undefined): string[] {
    if (!list) return [];
    if (typeof list === 'string') {
        return list
            .split(',')
            .map((s) => s.trim())
            .filter((s) => !!s);
    }
    return list.flatMap((s) => splitList(s));
}

function extractDictionaryLocalesAndFileTypes(
    config: CSpellSettingsWithSourceTrace,
): Map<string, DictionaryLocalesAndFileTypes> {
    const map = new Map<string, DictionaryLocalesAndFileTypes>();

    function getDict(name: string): DictionaryLocalesAndFileTypes {
        const found = map.get(name);
        if (found) return found;
        const dict: DictionaryLocalesAndFileTypes = { locales: new Set(), fileTypes: new Set() };
        map.set(name, dict);
        return dict;
    }

    const languageSettings = config.languageSettings || [];
    for (const lang of languageSettings) {
        const locales = splitList(lang.locale);
        const fileTypes = splitList(lang.languageId);
        const dicts = lang.dictionaries || [];
        for (const dictName of dicts) {
            const dict = getDict(dictName);
            for (const locale of locales) {
                if (locale) dict.locales.add(locale);
            }
            for (const fileType of fileTypes) {
                if (fileType) dict.fileTypes.add(fileType);
            }
        }
    }

    return map;
}

function extractInlineDictionaries(dict: DictionaryDefinition): string[] | undefined {
    const iDict = dict as DictionaryDefinitionInline;
    const inline: string[] = [];
    if (iDict.words?.length) {
        inline.push('[words]');
    }
    if (iDict.flagWords?.length) {
        inline.push('[flagWords]');
    }
    if (iDict.ignoreWords?.length) {
        inline.push('[ignoreWords]');
    }
    if (iDict.suggestWords?.length) {
        inline.push('[suggestWords]');
    }
    return inline.length ? inline : undefined;
}

function extractSpecialDictionaries(config: CSpellSettingsWithSourceTrace): ListDictionariesResult[] {
    const specialDictionaries: ListDictionariesResult[] = [];
    if (config.words?.length) {
        specialDictionaries.push(inlineDictionaries['[words]']);
    }
    if (config.flagWords?.length) {
        specialDictionaries.push(inlineDictionaries['[flagWords]']);
    }
    if (config.ignoreWords?.length) {
        specialDictionaries.push(inlineDictionaries['[ignoreWords]']);
    }
    if (config.suggestWords?.length) {
        specialDictionaries.push(inlineDictionaries['[suggestWords]']);
    }
    return specialDictionaries;
}

export async function listDictionaries(options: DictionariesOptions): Promise<ListDictionariesResult[]> {
    using configLoader = createRequestConfigLoader(createDefaultRequestContext());
    const configInfo = await loadConfigOrThrow(configLoader, options.config);
    const loadDefault = options.defaultConfiguration ?? configInfo.config.loadDefaultConfiguration ?? true;

    const configBase = mergeSettings(
        await getDefaultSettings(loadDefault),
        await configLoader.getGlobalSettings(),
        configInfo.config,
    );

    const useFileType = options.fileType === 'text' ? 'plaintext' : options.fileType;
    if (options.locale) {
        configBase.language = options.locale;
    }

    const config = combineTextAndLanguageSettings(configBase, '', useFileType || configBase.languageId || 'plaintext');
    const dictRefs = createDictionaryReferenceCollection(config.dictionaries || []);
    const allDictionaries = [...dictRefs.enabled(), ...dictRefs.blocked()];

    const dictionaryLocalesAndFileTypes = extractDictionaryLocalesAndFileTypes({
        ...config,
        dictionaries: allDictionaries,
    });

    const enabledDictionaries = new Set(dictRefs.enabled());
    const blockedDictionaries = new Set(dictRefs.blocked());

    function toListDictionariesResult(info: DictionaryDefinitionInfo): ListDictionariesResult {
        const dict = info.definition;
        const inline = extractInlineDictionaries(dict);
        return {
            name: info.name,
            description: info.description,
            enabled: enabledDictionaries.has(dict.name),
            blocked: blockedDictionaries.has(dict.name),
            path: info.path,
            displayPath: info.displayPath,
            inline,
            locales: [...(dictionaryLocalesAndFileTypes.get(dict.name)?.locales || [])].sort(),
            fileTypes: [...(dictionaryLocalesAndFileTypes.get(dict.name)?.fileTypes || [])].sort(),
        };
    }

    function filterDicts(dict: DictionaryDefinitionInfo): boolean {
        if (options.enabled === undefined) return true;
        return options.enabled === enabledDictionaries.has(dict.name);
    }

    const dictionaries = getDictionaryDefinitionInfo(config).filter(filterDicts);
    dictionaries.sort((a, b) => a.name.localeCompare(b.name));

    const specialDicts = options.enabled !== false ? extractSpecialDictionaries(config) : [];

    return [...specialDicts, ...dictionaries.map(toListDictionariesResult)];
}
