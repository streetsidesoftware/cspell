export type { CSpellSettingsInternal, CSpellSettingsInternalFinalized } from './CSpellSettingsInternalDef.js';
export {
    cleanCSpellSettingsInternal,
    createCSpellSettingsInternal,
    isCSpellSettingsInternal,
} from './CSpellSettingsInternalDef.js';
export {
    calcDictionaryDefsToLoad,
    filterDictDefsToLoad,
    mapDictDefsToInternal,
    mapDictDefToInternal,
} from './DictionarySettings.js';
export type {
    DictionaryDefinitionInlineInternal,
    DictionaryDefinitionInternal,
    DictionaryDefinitionSimpleInternal,
    DictionaryFileDefinitionInternal,
} from './InternalDictionaryDef.js';
export {
    isDictionaryDefinitionInlineInternal,
    isDictionaryFileDefinitionInternal,
    writtenDictionarySource,
} from './InternalDictionaryDef.js';
