import { promises as fs, realpath } from 'node:fs';
import * as path from 'node:path';

import type { CSpellUserSettings, Glob } from '@cspell/cspell-types';
import type { GlobPatternWithRoot } from 'cspell-glob';
import { fileOrGlobToGlob, globInFolder, GlobMatcher } from 'cspell-glob';
import type { GlobOptions as TinyGlobbyOptions } from 'tinyglobby';
import { glob as tinyGlob } from 'tinyglobby';

import { clean } from '../util/util.js';
import { createSymlinkChecker, isMissingPathError } from './symlinks.js';

// cspell:ignore tinyglobby

/**
 * This is a subset of IOptions from 'glob'.
 */
export interface GlobOptions {
    cwd?: string | undefined;
    root?: string | undefined;
    dot?: boolean | undefined;
    nodir?: boolean | undefined; // cspell:ignore nodir
    ignore?: string | Array<string> | undefined;
    /**
     * Follow symbolic links.
     */
    followSymlinks?: boolean | undefined;
    onBrokenSymlink?: ((filename: string) => void) | undefined;
}

const defaultExcludeGlobs = ['node_modules/**'];

/**
 *
 * @param pattern - glob patterns and NOT file paths. It can be a file path turned into a glob.
 * @param options - search options.
 */
export async function globP(pattern: string | string[], options?: GlobOptions): Promise<string[]> {
    const cwd = options?.root || options?.cwd || process.cwd();
    const ignoreRaw = typeof options?.ignore === 'string' ? [options.ignore] : options?.ignore;
    const ignore = ignoreRaw?.filter((g) => !g.startsWith('../'));
    const onlyFiles = options?.nodir;
    const dot = options?.dot;
    const patterns = typeof pattern === 'string' ? [pattern] : pattern;
    const useOptions: TinyGlobbyOptions = clean({
        cwd,
        onlyFiles,
        dot,
        ignore,
        absolute: true,
        followSymbolicLinks: options?.followSymlinks ?? false,
        expandDirectories: false,
        // debug: true,
    });

    const onBrokenSymlink = options?.followSymlinks ? options.onBrokenSymlink : undefined;
    const unresolvedLinks = onBrokenSymlink ? new Set<string>() : undefined;
    if (unresolvedLinks) {
        // The crawler resolves links with the two-argument, string-path form of realpath.
        const observeRealpath = (filename: string, callback: Parameters<typeof realpath>[1]): void =>
            realpath(filename, (error, resolvedPath) => {
                if (isMissingPathError(error)) unresolvedLinks.add(path.resolve(filename));
                callback(error, resolvedPath);
            });
        useOptions.fs = { realpath: observeRealpath as typeof realpath };
    }

    const compare = new Intl.Collator('en').compare;
    const absolutePaths = (await tinyGlob(patterns, useOptions)).sort(compare);
    if (unresolvedLinks && onBrokenSymlink) {
        const symlinks = createSymlinkChecker(cwd);
        // Match the way the search does: a glob such as `../other/*.md` starts in `../other`, and `**` doesn't leave
        // the folder a glob starts in.
        const globs = patterns.map((glob) => ({ ...fileOrGlobToGlob(glob, cwd), isGlobalPattern: false }));
        const matcher = new GlobMatcher(globs, { root: cwd, mode: 'include', dot: dot ?? false });
        const broken = new Set<string>();
        for (const filename of unresolvedLinks) {
            if (matcher.matchEx(filename).matched && (await symlinks.isBrokenSymlink(filename))) broken.add(filename);
        }
        for (const glob of patterns) {
            const filename = await symlinks.findBrokenSymlinkInGlob(glob);
            if (filename) broken.add(filename);
        }
        [...broken].sort(compare).forEach(onBrokenSymlink);
    }
    const relativePaths = absolutePaths.map((absFilename) => path.relative(cwd, absFilename));
    return relativePaths;
}

export function calcGlobs(commandLineExclude: string[] | undefined): { globs: string[]; source: string } {
    const globs = new Set(
        (commandLineExclude || []).flatMap((glob) => glob.split(/(?<!\\)\s+/g)).map((g) => g.replaceAll('\\ ', ' ')),
    );
    const commandLineExcludes = {
        globs: [...globs],
        source: 'arguments',
    };
    const defaultExcludes = {
        globs: defaultExcludeGlobs,
        source: 'default',
    };

    return commandLineExcludes.globs.length ? commandLineExcludes : defaultExcludes;
}

export interface GlobSrcInfo {
    matcher: GlobMatcher;
    source: string;
}

interface ExtractPatternResult {
    glob: GlobPatternWithRoot;
    source: string;
}

export function extractPatterns(globs: GlobSrcInfo[]): ExtractPatternResult[] {
    const r = globs.reduce((info: ExtractPatternResult[], g: GlobSrcInfo) => {
        const source = g.source;
        const patterns = g.matcher.patternsNormalizedToRoot;
        return [...info, ...patterns.map((glob) => ({ glob, source }))];
    }, []);

    return r;
}

export function calcExcludeGlobInfo(root: string, commandLineExclude: string[] | string | undefined): GlobSrcInfo[] {
    commandLineExclude = typeof commandLineExclude === 'string' ? [commandLineExclude] : commandLineExclude;
    const choice = calcGlobs(commandLineExclude);
    const matcher = new GlobMatcher(choice.globs, { root, dot: true });
    return [
        {
            matcher,
            source: choice.source,
        },
    ];
}

export function extractGlobExcludesFromConfig(root: string, source: string, config: CSpellUserSettings): GlobSrcInfo[] {
    if (!config.ignorePaths || !config.ignorePaths.length) {
        return [];
    }
    const matcher = new GlobMatcher(config.ignorePaths, { root, dot: true });
    return [{ source, matcher }];
}

/**
 * Build GlobMatcher from command line or config file globs.
 * @param globs Glob patterns or file paths
 * @param root - directory to use as the root
 */
export function buildGlobMatcher(globs: Glob[], root: string, isExclude: boolean): GlobMatcher {
    const withRoots = globs.map((g) => {
        const source = typeof g === 'string' ? 'command line' : undefined;
        return { source, ...fileOrGlobToGlob(g, root) };
    });

    return new GlobMatcher(withRoots, { root, mode: isExclude ? 'exclude' : 'include' });
}

export function extractGlobsFromMatcher(globMatcher: GlobMatcher): string[] {
    return globMatcher.patternsNormalizedToRoot.map((g) => g.glob);
}

export function normalizeGlobsToRoot(globs: Glob[], root: string, isExclude: boolean): string[] {
    const urls = globs.filter((g): g is string => typeof g === 'string' && isPossibleUrlRegExp.test(g));
    const onlyGlobs = globs.filter((g) => typeof g !== 'string' || !isPossibleUrlRegExp.test(g));
    return [urls, extractGlobsFromMatcher(buildGlobMatcher(onlyGlobs, root, isExclude))].flat();
}

const isPossibleGlobRegExp = /[()*?[{}]/;
const isPossibleUrlRegExp = /^[\d_a-z-]{3,}:\/\//;

/**
 * If a 'glob' is a path to a directory, then append `**` so that
 * directory searches work.
 * @param glob - a glob, file, or directory
 * @param root - root to use.
 * @returns `**` is appended directories.
 */
async function adjustPossibleDirectory(glob: Glob, root: string): Promise<Glob> {
    const g =
        typeof glob === 'string'
            ? {
                  glob,
                  root,
              }
            : {
                  glob: glob.glob,
                  root: glob.root ?? root,
              };

    // Do not ask the file system to look up obvious glob patterns.
    if (isPossibleGlobRegExp.test(g.glob)) {
        return glob;
    }

    if (isPossibleUrlRegExp.test(g.glob)) {
        return glob;
    }

    const dirPath = path.resolve(g.root, g.glob);
    try {
        const stat = await fs.stat(dirPath);
        if (stat.isDirectory()) {
            const useGlob = globInFolder(posixPath(g.glob), '**');
            return typeof glob === 'string' ? useGlob : { ...glob, glob: useGlob };
        }
    } catch {
        // it was not possible to access the dirPath, no problem, just let the file glob search look for it.
        return glob;
    }
    return glob;
}

function posixPath(p: string): string {
    return path.sep === '\\' ? p.replaceAll('\\', '/') : p;
}

export async function normalizeFileOrGlobsToRoot(globs: Glob[], root: string): Promise<string[]> {
    const adjustedGlobs = await Promise.all(globs.map((g) => adjustPossibleDirectory(g, root)));
    return normalizeGlobsToRoot(adjustedGlobs, root, false);
}
