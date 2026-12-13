import {
    checkFilenameMatchesExcludeGlob,
    checkFilenameMatchesExcludeGlobFilesOnly,
} from '../globs/checkFilenameMatchesGlob.js';
import type { CSpellSettingsI, CSpellSettingsWSTO } from './CSpellSettingsServer.js';
import { mergeSettings, toInternalSettings } from './CSpellSettingsServer.js';

/**
 * Options that set the root folder used by globs.
 */
export interface RootFolderOptions {
    /**
     * The folder that `${root}` stands for in globs. It is also the root of a glob that has none.
     *
     * @defaultValue the current working directory
     */
    root?: URL | undefined;
}

/**
 * Apply the `overrides` whose `filename` globs match a file.
 * @param settings - the settings with the overrides.
 * @param filename - the file to match.
 * @param options - the root folder used by the globs.
 * @returns the settings with the matching overrides merged in.
 */
export function calcOverrideSettings(
    settings: CSpellSettingsWSTO,
    filename: string,
    options?: RootFolderOptions,
): CSpellSettingsI {
    const _settings = toInternalSettings(settings);
    const overrides = _settings.overrides || [];
    const matchesGlob =
        _settings.features?.overrideGlobsMatchFilesOnly === true
            ? checkFilenameMatchesExcludeGlobFilesOnly
            : checkFilenameMatchesExcludeGlob;
    const root = options?.root;

    const result = overrides
        .filter((override) => matchesGlob(filename, override.filename, root))
        .reduce((settings, override) => mergeSettings(settings, override), _settings);
    return result;
}
