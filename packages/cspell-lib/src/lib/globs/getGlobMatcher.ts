import type { Glob } from '@cspell/cspell-types';
import type { GlobMatchOptions } from 'cspell-glob';
import { GlobMatcher } from 'cspell-glob';

import { onClearCache } from '../events/index.js';
import { ENV_CSPELL_GLOB_ROOT } from '../Settings/constants.js';

type GlobObj = Exclude<Glob, string> | Glob[];

const excludeCache = createMatcherCache(undefined);
const filesOnlyCache = createMatcherCache({ extendNested: false });

onClearCache(() => {
    excludeCache.clear();
    filesOnlyCache.clear();
});

const emptyIgnorePaths: Glob[] = [];

export function getGlobMatcherForExcluding(glob: Glob | Glob[] | undefined): GlobMatcher {
    return excludeCache.get(glob);
}

/**
 * Like {@link getGlobMatcherForExcluding}, but a glob only matches the path it names.
 */
export function getGlobMatcherForExcludingFilesOnly(glob: Glob | Glob[] | undefined): GlobMatcher {
    return filesOnlyCache.get(glob);
}

interface MatcherCache {
    get(glob: Glob | Glob[] | undefined): GlobMatcher;
    clear(): void;
}

function createMatcherCache(options: GlobMatchOptions | undefined): MatcherCache {
    const simpleGlobCache = new Map<string, GlobMatcher>();
    let globCache = new WeakMap<GlobObj, GlobMatcher>();
    // The root of the run, which replaces `${root}` in globs. `cspell lint --root` sets it. Without it, a matcher uses
    // the current folder.
    let root: string | undefined;

    function get(glob: Glob | Glob[] | undefined): GlobMatcher {
        const envRoot = process.env[ENV_CSPELL_GLOB_ROOT];
        if (envRoot !== root) {
            clear();
            root = envRoot;
        }
        if (!glob || (Array.isArray(glob) && !glob.length)) return getGlobMatcherGlobGlob(emptyIgnorePaths);
        return typeof glob === 'string' ? getGlobMatcherGlobString(glob) : getGlobMatcherGlobGlob(glob);
    }

    function getGlobMatcherGlobString(glob: string): GlobMatcher {
        const cached = simpleGlobCache.get(glob);
        if (cached) return cached;
        const m = new GlobMatcher(glob, { ...options, root });
        simpleGlobCache.set(glob, m);
        return m;
    }

    function getGlobMatcherGlobGlob(glob: GlobObj): GlobMatcher {
        const cached = globCache.get(glob);
        if (cached) return cached;
        const m = new GlobMatcher(glob, { ...options, root });
        globCache.set(glob, m);
        return m;
    }

    function clear(): void {
        globCache = new WeakMap();
        simpleGlobCache.clear();
    }

    return { get, clear };
}
