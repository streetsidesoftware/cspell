import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Glob } from '@cspell/cspell-types';

import { windowsDriveLetterToUpper } from '../../../util/url.js';
import type { ConfigLoaderContext } from './ConfigLoaderContext.js';
import { isLegacyGlobBehaviorEnabled } from './ConfigLoaderContext.js';
import type { CSpellSettingsWST } from './types.js';

/**
 * A config file in one of these folders takes the folder above as its glob root.
 */
export const nestedConfigDirectories: Record<string, true> = {
    '.vscode': true,
    '.config': true, // this should be removed in the future, but it is a breaking change.
};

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
    const { root } = context;
    if (!root || !isLegacyGlobBehaviorEnabled(context)) return false;
    if (settings.version || settings.globRoot !== undefined) return false;
    if (isSameFolder(ownGlobRoot(urlSettingsFile), root)) return false;
    return hasTiedGlob(settings);
}

/**
 * The `globRoot` value, relative to the config file, that a config file with no `version` and no `globRoot` takes
 * when the legacy glob behavior doesn't apply.
 * @param urlSettingsFile - The config file.
 */
export function ownGlobRootValue(urlSettingsFile: URL): '.' | '..' {
    const dir = new URL('.', urlSettingsFile);
    return path.posix.basename(dir.pathname) in nestedConfigDirectories ? '..' : '.';
}

function ownGlobRoot(urlSettingsFile: URL): URL {
    return new URL(ownGlobRootValue(urlSettingsFile), urlSettingsFile);
}

function isSameFolder(a: URL, b: URL): boolean {
    if (a.protocol !== 'file:' || b.protocol !== 'file:') return withSlash(a.href) === withSlash(b.href);
    return toFolderPath(a) === toFolderPath(b);
}

function withSlash(href: string): string {
    return href.endsWith('/') ? href : href + '/';
}

function toFolderPath(url: URL): string {
    return windowsDriveLetterToUpper(path.resolve(fileURLToPath(url)));
}

function hasTiedGlob(settings: CSpellSettingsWST): boolean {
    const overrideGlobs = settings.overrides?.flatMap((override) => override.filename) ?? [];
    if (settings.files?.some(isTiedGlob)) return true;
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
