import type { Glob } from '@cspell/cspell-types';
import { AutoResolveMap, AutoResolveWeakMap } from '@streetsidesoftware/auto-resolve-map';
import type { GlobMatchOptions } from 'cspell-glob';
import { GlobMatcher } from 'cspell-glob';

import { onClearCache } from '../events/index.js';
import { toFilePathOrHref } from '../util/url.js';

type GlobObj = Exclude<Glob, string> | Glob[];

const excludeCache = createMatcherCache(undefined);
const filesOnlyCache = createMatcherCache({ extendNested: false });

onClearCache(() => {
    excludeCache.clear();
    filesOnlyCache.clear();
});

const emptyIgnorePaths: Glob[] = [];

/**
 * @param glob - the globs to match.
 * @param root - the folder that `${root}` stands for, and the root of a glob without one. Default: the current
 *   working directory.
 */
export function getGlobMatcherForExcluding(glob: Glob | Glob[] | undefined, root?: URL): GlobMatcher {
    return excludeCache.get(glob, root);
}

/**
 * Like {@link getGlobMatcherForExcluding}, but a glob only matches the path it names.
 */
export function getGlobMatcherForExcludingFilesOnly(glob: Glob | Glob[] | undefined, root?: URL): GlobMatcher {
    return filesOnlyCache.get(glob, root);
}

interface MatcherCache {
    get(glob: Glob | Glob[] | undefined, root: URL | undefined): GlobMatcher;
    clear(): void;
}

interface RootMatcherCache {
    readonly options: GlobMatchOptions | undefined;
    readonly simpleGlobCache: AutoResolveMap<string, GlobMatcher>;
    readonly globCache: AutoResolveWeakMap<GlobObj, GlobMatcher>;
}

function createMatcherCache(options: GlobMatchOptions | undefined): MatcherCache {
    // One cache per root, keyed by its href. The empty key is for no root.
    const rootCaches = new AutoResolveMap<string, RootMatcherCache>();

    function get(glob: Glob | Glob[] | undefined, root: URL | undefined): GlobMatcher {
        const cache = rootCaches.getOrInsertComputed(root?.href ?? '', () => createRootCache(options, root));
        const globs = !glob || (Array.isArray(glob) && !glob.length) ? emptyIgnorePaths : glob;
        return typeof globs === 'string'
            ? cache.simpleGlobCache.getOrInsertComputed(globs, (g) => new GlobMatcher(g, cache.options))
            : cache.globCache.getOrInsertComputed(globs, (g) => new GlobMatcher(g, cache.options));
    }

    function clear(): void {
        rootCaches.clear();
    }

    return { get, clear };
}

function createRootCache(options: GlobMatchOptions | undefined, root: URL | undefined): RootMatcherCache {
    return {
        options: root ? { ...options, root: toFilePathOrHref(root) } : options,
        simpleGlobCache: new AutoResolveMap(),
        globCache: new AutoResolveWeakMap(),
    };
}
