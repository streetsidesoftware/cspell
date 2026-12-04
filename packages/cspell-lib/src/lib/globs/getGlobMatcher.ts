import type { Glob } from '@cspell/cspell-types';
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
    readonly simpleGlobCache: Map<string, GlobMatcher>;
    readonly globCache: WeakMap<GlobObj, GlobMatcher>;
}

function createMatcherCache(options: GlobMatchOptions | undefined): MatcherCache {
    // One cache per root, keyed by its href. The empty key is for no root.
    const rootCaches = new Map<string, RootMatcherCache>();

    function get(glob: Glob | Glob[] | undefined, root: URL | undefined): GlobMatcher {
        const cache = getRootCache(root);
        if (!glob || (Array.isArray(glob) && !glob.length)) return getGlobMatcherGlobGlob(cache, emptyIgnorePaths);
        return typeof glob === 'string' ? getGlobMatcherGlobString(cache, glob) : getGlobMatcherGlobGlob(cache, glob);
    }

    function getRootCache(root: URL | undefined): RootMatcherCache {
        const key = root?.href ?? '';
        const found = rootCaches.get(key);
        if (found) return found;
        const cache: RootMatcherCache = {
            options: root ? { ...options, root: toFilePathOrHref(root) } : options,
            simpleGlobCache: new Map(),
            globCache: new WeakMap(),
        };
        rootCaches.set(key, cache);
        return cache;
    }

    function clear(): void {
        rootCaches.clear();
    }

    return { get, clear };
}

function getGlobMatcherGlobString(cache: RootMatcherCache, glob: string): GlobMatcher {
    const cached = cache.simpleGlobCache.get(glob);
    if (cached) return cached;
    const m = new GlobMatcher(glob, cache.options);
    cache.simpleGlobCache.set(glob, m);
    return m;
}

function getGlobMatcherGlobGlob(cache: RootMatcherCache, glob: GlobObj): GlobMatcher {
    const cached = cache.globCache.get(glob);
    if (cached) return cached;
    const m = new GlobMatcher(glob, cache.options);
    cache.globCache.set(glob, m);
    return m;
}
