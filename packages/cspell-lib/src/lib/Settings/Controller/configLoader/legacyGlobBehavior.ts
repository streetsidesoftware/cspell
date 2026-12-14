import type { Glob } from '@cspell/cspell-types';

import { configSettingsFileVersion0_1 } from '../../constants.js';
import type { ConfigLoaderContext } from './ConfigLoaderContext.js';
import { isLegacyGlobBehaviorEnabled } from './ConfigLoaderContext.js';
import { calculateRelativeGlobRoot, formatGlobRoot } from './globRoot.js';
import type { CSpellSettingsWST } from './types.js';

/**
 * Return the legacy glob root of a config file that sets no `globRoot`, or `undefined` when the legacy glob root
 * doesn't apply.
 *
 * A `version: '0.1'` config file always has one.
 * @param settings - The config file's settings, before they are normalized.
 * @param context - The run's context.
 */
export function calculateLegacyGlobRoot(
    settings: CSpellSettingsWST,
    context: ConfigLoaderContext,
): '${root}' | '${cwd}' | undefined {
    if (settings.version === configSettingsFileVersion0_1) return context.root ? '${root}' : '${cwd}';
    return usesLegacyGlobRoot(settings, context) ? '${root}' : undefined;
}

/**
 * Tell whether a config file that sets no `globRoot` takes the root as its glob root, because of the legacy glob
 * behavior.
 * @param settings - The config file's settings, before they are normalized.
 * @param context - The run's context.
 */
function usesLegacyGlobRoot(
    settings: CSpellSettingsWST,
    context: ConfigLoaderContext,
): context is ConfigLoaderContext & { root: URL } {
    return !!context.root && !settings.version && isLegacyGlobBehaviorEnabled(context);
}

/**
 * Tell whether to warn about a config file: the legacy glob behavior moves its glob root to the root, and it has
 * globs that match other files because of that.
 * @param settings - The config file's settings, before they are normalized.
 * @param urlSettingsFile - The config file.
 * @param context - The run's context.
 */
export function shouldWarnAboutLegacyGlobs(
    settings: CSpellSettingsWST,
    urlSettingsFile: URL,
    context: ConfigLoaderContext,
): boolean {
    if (typeof settings.globRoot === 'string' || !usesLegacyGlobRoot(settings, context)) return false;
    const globRootUrl = new URL(calculateRelativeGlobRoot(urlSettingsFile), urlSettingsFile);
    if (formatGlobRoot(globRootUrl) === formatGlobRoot(context.root)) return false;
    return hasGlobDependentUponGlobRoot(settings);
}

function hasGlobDependentUponGlobRoot(settings: CSpellSettingsWST): boolean {
    if (someGlob(settings.files, isGlobDependentUponGlobRoot)) return true;
    if (someGlob(settings.ignorePaths, isExcludeGlobDependentUponGlobRoot)) return true;
    return !!settings.overrides?.some((override) => someGlob(override.filename, isExcludeGlobDependentUponGlobRoot));
}

/**
 * Test a config file's globs, which can be a single glob, a list, or missing.
 */
function someGlob(globs: Glob | Glob[] | undefined, test: (glob: Glob) => boolean): boolean {
    if (!globs) return false;
    return Array.isArray(globs) ? globs.some(test) : test(globs);
}

/**
 * Tell whether a glob changes what it matches when its glob root moves.
 * A glob that starts with `**`, `${cwd}` or `${root}`, after any `!`, doesn't.
 */
function isGlobDependentUponGlobRoot(glob: Glob): boolean {
    if (typeof glob !== 'string') return glob.root === undefined && isGlobDependentUponGlobRoot(glob.glob);
    return !/^!*(?:\*\*|\$\{cwd\}|\$\{root\})/.test(glob);
}

/**
 * Tell whether an `ignorePaths` or `overrides` glob changes what it matches when its glob root moves.
 * These globs match at any depth when their only slash is a trailing one, such as `node_modules` or `generated/`.
 */
function isExcludeGlobDependentUponGlobRoot(glob: Glob): boolean {
    if (typeof glob !== 'string') return glob.root === undefined && isExcludeGlobDependentUponGlobRoot(glob.glob);
    return isGlobDependentUponGlobRoot(glob) && glob.replace(/\/$/, '').includes('/');
}

/**
 * A warning about a config file whose globs the legacy glob behavior makes relative to the root.
 */
export interface LegacyGlobBehaviorWarning extends Error {
    /** The config file. */
    readonly configUrl: URL;
    /**
     * The `globRoot` that makes the config file's globs relative to the config file:
     * - `..` for a config file in a `.vscode` or `.config` folder;
     * - `.` for any other config file.
     */
    readonly globRoot: '.' | '..';
}

/**
 * Tell whether an error is a {@link LegacyGlobBehaviorWarning}.
 * @param error - The error to check.
 */
export function isLegacyGlobBehaviorWarning(error: unknown): error is LegacyGlobBehaviorWarning {
    return error instanceof LegacyGlobWarning;
}

/**
 * Create the warning for a config file whose glob root the legacy glob behavior moves.
 * @param urlSettingsFile - The config file.
 */
export function createLegacyGlobBehaviorWarning(urlSettingsFile: URL): LegacyGlobBehaviorWarning {
    return new LegacyGlobWarning(urlSettingsFile, calculateRelativeGlobRoot(urlSettingsFile));
}

class LegacyGlobWarning extends Error implements LegacyGlobBehaviorWarning {
    readonly configUrl: URL;
    readonly globRoot: '.' | '..';

    constructor(configUrl: URL, globRoot: '.' | '..') {
        super('Globs in this config file use legacy behavior that will change in an upcoming version.');
        this.name = 'LegacyGlobBehaviorWarning';
        this.configUrl = configUrl;
        this.globRoot = globRoot;
    }
}
