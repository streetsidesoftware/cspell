import type { CSpellSettings, DictionaryDefinition } from '@cspell/cspell-types';

import { writtenPathToShow } from '../util/writtenPath.js';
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
export function getDictionaryInfo(settings: CSpellSettings | CSpellSettingsInternal): Promise<DictionaryInfo[]> {
    return Promise.all((settings.dictionaryDefinitions || []).map(toDictionaryInfo));
}

async function toDictionaryInfo(definition: DictionaryDefinition): Promise<DictionaryInfo> {
    return {
        name: definition.name,
        description: definition.description,
        path: await shownPath(definition),
        definition,
    };
}

function shownPath(definition: DictionaryDefinition): string | undefined | Promise<string> {
    const written = (definition as DictionaryFileDefinitionInternal).__writtenPath;
    return written && definition.path ? writtenPathToShow(definition.path, written) : definition.path;
}
