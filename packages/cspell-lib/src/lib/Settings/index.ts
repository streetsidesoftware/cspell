export type { RootFolderOptions } from './calcOverrideSettings.js';
export { calcOverrideSettings } from './calcOverrideSettings.js';
export { checkFilenameMatchesGlob } from './checkFilenameMatchesGlob.js';
export { currentSettingsFileVersion } from './constants.js';
export type {
    ConfigLoaderContext,
    CSpellConfigFile,
    ICSpellConfigFile,
    ImportFileRefWithWarnings,
    LegacyGlobBehaviorWarning,
    StopAtLocation,
} from './Controller/configLoader/index.js';
export {
    clearCachedSettingsFiles,
    createConfigLoader,
    defaultConfigFilenames,
    defaultFileName,
    extractImportErrors,
    extractImportWarnings,
    getCachedFileSize,
    getDefaultConfigLoader,
    getGlobalSettings,
    getGlobalSettingsAsync,
    isLegacyGlobBehaviorWarning,
    loadConfig,
    loadPnP,
    readConfigFile,
    readRawSettings,
    readSettings,
    readSettingsFiles,
    resolveConfigFileImports,
    resolveConfigFiles,
    resolveSettingsImports,
    searchForConfig,
    searchForConfigWithResolvedStops,
    sectionCSpell,
} from './Controller/configLoader/index.js';
export { ImportError } from './Controller/ImportError.js';
export type { ConfigurationDependencies, ImportFileRefWithError } from './CSpellSettingsServer.js';
export {
    extractDependencies,
    finalizeSettings,
    getSources,
    mergeInDocSettings,
    mergeSettings,
    toCSpellSettingsWithOutSourceTrace,
} from './CSpellSettingsServer.js';
export { defaultSettingsLoader, getDefaultBundledSettingsAsync, getDefaultSettings } from './DefaultSettings.js';
export type { DictionaryDefinitionInfo } from './DictionaryDefinitionInfo.js';
export { getDictionaryDefinitionInfo } from './DictionaryDefinitionInfo.js';
export type { DictionaryReferenceCollection } from './DictionaryReferenceCollection.js';
export { createDictionaryReferenceCollection } from './DictionaryReferenceCollection.js';
export type {
    CSpellSettingsInternal,
    CSpellSettingsInternalFinalized,
    DictionaryDefinitionInlineInternal,
    DictionaryDefinitionInternal,
    DictionaryDefinitionSimpleInternal,
    DictionaryFileDefinitionInternal,
} from './internal/index.js';
export {
    calcDictionaryDefsToLoad,
    createCSpellSettingsInternal,
    filterDictDefsToLoad,
    isDictionaryDefinitionInlineInternal,
    isDictionaryFileDefinitionInternal,
    mapDictDefToInternal,
} from './internal/index.js';
