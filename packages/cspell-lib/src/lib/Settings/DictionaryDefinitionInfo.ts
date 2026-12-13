import type { CSpellSettings, DictionaryDefinition } from '@cspell/cspell-types';

import { toDisplayFileLocation } from '../util/url.js';
import type { CSpellSettingsInternal } from './internal/index.js';

/**
 * Information about a dictionary defined in the settings.
 */
export interface DictionaryDefinitionInfo {
    /** The name of the dictionary. */
    name: string;
    /** The description of the dictionary. */
    description?: string | undefined;
    /** The location of the dictionary file. */
    path?: string | undefined;
    /**
     * How to show the location of the dictionary file:
     * - a URL, without its user name, password, query or fragment;
     * - text to show as it is, such as a path that can't be used.
     */
    displayPath?: URL | string | undefined;
    /** The dictionary definition. */
    definition: DictionaryDefinition;
}

/**
 * Get information about the dictionaries defined in the settings.
 * @param settings - the settings, such as those from `readSettings` or `mergeSettings`.
 * @returns one entry for each dictionary definition, in order.
 */
export function getDictionaryDefinitionInfo(
    settings: CSpellSettings | CSpellSettingsInternal,
): DictionaryDefinitionInfo[] {
    return (settings.dictionaryDefinitions || []).map(toDictionaryDefinitionInfo);
}

function toDictionaryDefinitionInfo(definition: DictionaryDefinition): DictionaryDefinitionInfo {
    return {
        name: definition.name,
        description: definition.description,
        path: definition.path,
        displayPath: definition.path ? toDisplayFileLocation(definition.path) : undefined,
        definition,
    };
}
