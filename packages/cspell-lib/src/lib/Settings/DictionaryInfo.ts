import type { CSpellSettings, DictionaryDefinition } from '@cspell/cspell-types';

import type { CSpellSettingsInternal, DictionaryFileDefinitionInternal } from './internal/index.js';

/**
 * Information about a dictionary defined in the settings.
 */
export interface DictionaryInfo {
    /** The name of the dictionary. */
    name: string;
    /** The description of the dictionary. */
    description?: string | undefined;
    /** The path to the dictionary file, as it should be shown to users. */
    path?: string | undefined;
    /** The dictionary definition. */
    definition: DictionaryDefinition;
}

/**
 * Get information about the dictionaries defined in the settings.
 * @param settings - the settings, such as those from `readSettings` or `mergeSettings`.
 * @returns one entry for each dictionary definition, in order.
 */
export function getDictionaryInfo(settings: CSpellSettings | CSpellSettingsInternal): DictionaryInfo[] {
    return (settings.dictionaryDefinitions || []).map(toDictionaryInfo);
}

function toDictionaryInfo(definition: DictionaryDefinition): DictionaryInfo {
    const raw = (definition as DictionaryFileDefinitionInternal).__rawPath;
    return {
        name: definition.name,
        description: definition.description,
        path: raw ?? definition.path,
        definition,
    };
}
