export type { IConfigLoader } from './configLoader.js';
export {
    __testing__,
    ConfigLoader,
    createConfigLoader,
    defaultFileName,
    loadPnP,
    sectionCSpell,
} from './configLoader.js';
export type { ConfigLoaderContext } from './ConfigLoaderContext.js';
export { defaultConfigFilenames } from './configLocations.js';
export type { StopAtLocation } from './configSearch.js';
export type { CSpellConfigFile, ICSpellConfigFile } from './defaultConfigLoader.js';
export {
    clearCachedSettingsFiles,
    getCachedFileSize,
    getDefaultConfigLoader,
    getGlobalSettings,
    getGlobalSettingsAsync,
    loadConfig,
    readConfigFile,
    readRawSettings,
    resolveConfigFileImports,
    resolveConfigFiles,
    resolveSettingsImports,
    searchForConfig,
} from './defaultConfigLoader.js';
export type { ImportFileRefWithError } from './extractImportErrors.js';
export { extractImportErrors, extractImportRefs } from './extractImportErrors.js';
export { readSettings } from './readSettings.js';
export { readSettingsFiles } from './readSettingsFiles.js';
