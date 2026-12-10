import type { Glob } from '@cspell/cspell-types';

import { getGlobMatcherForExcluding, getGlobMatcherForExcludingFilesOnly } from './getGlobMatcher.js';

/**
 * @param filename - filename
 * @param globs - globs
 * @param root - the folder that `${root}` stands for, and the root of a glob without one.
 * @returns true if it matches
 */
export function checkFilenameMatchesExcludeGlob(filename: string, globs: Glob | Glob[], root?: URL): boolean {
    const m = getGlobMatcherForExcluding(globs, root);
    return m.match(filename);
}

/**
 * Like {@link checkFilenameMatchesExcludeGlob}, but a glob only matches the path it names.
 * @param filename - filename
 * @param globs - globs
 * @param root - the folder that `${root}` stands for, and the root of a glob without one.
 * @returns true if it matches
 */
export function checkFilenameMatchesExcludeGlobFilesOnly(filename: string, globs: Glob | Glob[], root?: URL): boolean {
    const m = getGlobMatcherForExcludingFilesOnly(globs, root);
    return m.match(filename);
}
