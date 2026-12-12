export const configSettingsFileVersion0_1 = '0.1';
export const configSettingsFileVersion0_2 = '0.2';
export const currentSettingsFileVersion: typeof configSettingsFileVersion0_2 = configSettingsFileVersion0_2;
/**
 * @deprecated cspell-lib no longer reads this environment variable. Use `globRoot` in the config file, or give the
 * root to the config loader with `setContext`.
 */
export const ENV_CSPELL_GLOB_ROOT = 'CSPELL_GLOB_ROOT';
export const defaultConfigFileModuleRef = '@cspell/cspell-bundled-dicts/cspell-default.json';
// export const defaultConfigFileModuleRef = '@cspell/cspell-bundled-dicts/cspell-bundled.js';
