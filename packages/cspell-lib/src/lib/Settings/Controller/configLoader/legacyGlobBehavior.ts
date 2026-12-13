import type { Glob } from '@cspell/cspell-types';

import type { ConfigLoaderContext } from './ConfigLoaderContext.js';
import { isLegacyGlobBehaviorEnabled } from './ConfigLoaderContext.js';
import { calculateGlobRootForUrl, formatGlobRoot } from './globRoot.js';
import type { CSpellSettingsWST } from './types.js';

/**
 * Whether the legacy glob behavior moves a config file's glob root to the root, and the file has globs that move with
 * it.
 * @param settings - The config file's settings, before they are normalized.
 * @param urlSettingsFile - The config file.
 * @param context - The run's context.
 */
export function legacyGlobBehaviorMovesGlobs(
    settings: CSpellSettingsWST,
    urlSettingsFile: URL,
    context: ConfigLoaderContext,
): boolean {
    if (!context.root || !isLegacyGlobBehaviorEnabled(context)) return false;
    if (settings.version || settings.globRoot !== undefined) return false;
    const ownGlobRoot = new URL(calculateGlobRootForUrl(urlSettingsFile), urlSettingsFile);
    if (formatGlobRoot(ownGlobRoot) === formatGlobRoot(context.root)) return false;
    return hasTiedGlob(settings);
}

function hasTiedGlob(settings: CSpellSettingsWST): boolean {
    if (settings.files?.some(isTiedGlob)) return true;
    const overrideGlobs = settings.overrides?.flatMap((override) => override.filename) ?? [];
    return [settings.ignorePaths, overrideGlobs].some((globs) => globs?.some(isTiedNestedGlob));
}

/**
 * A glob tied to its glob root changes what it matches when the glob root moves.
 * A glob that starts with `**`, `${cwd}` or `${root}`, after any `!`, isn't tied.
 */
function isTiedGlob(glob: Glob): boolean {
    if (typeof glob !== 'string') return glob.root === undefined && isTiedGlob(glob.glob);
    return !/^!*(?:\*\*|\$\{cwd\}|\$\{root\})/.test(glob);
}

/**
 * `ignorePaths` and `overrides` globs match at any depth when their only slash is a trailing one,
 * such as `node_modules` or `generated/`, so they aren't tied either.
 */
function isTiedNestedGlob(glob: Glob): boolean {
    if (typeof glob !== 'string') return glob.root === undefined && isTiedNestedGlob(glob.glob);
    return isTiedGlob(glob) && glob.replace(/\/$/, '').includes('/');
}
