/* eslint-disable no-irregular-whitespace */
import { FileUrlBuilder } from '@cspell/url';

import type {
    GlobPattern,
    GlobPatternNormalized,
    GlobPatternWithOptionalRoot,
    GlobPatternWithRoot,
    PathInterface,
} from './GlobMatcherTypes.ts';

// const relRegExp = /^\..?[\\/]/;
/** test for glob patterns starting with `**` */
const isGlobalPatternRegExp = /^!*[*]{2}/;

const hasGlobCharactersRegExp = /[*?{}[\]]/;

const fileUrlBuilder = new FileUrlBuilder();

/** The platform's path module: `path.win32` on Windows, `path.posix` elsewhere. */
export const defaultPath: PathInterface = fileUrlBuilder.path;

export const GlobPlaceHolders = {
    cwd: '${cwd}',
    root: '${root}',
};

const globPlaceHolders: readonly string[] = Object.values(GlobPlaceHolders);

export const GlobPatterns = {
    suffixAny: '/**',
    /**
     * Use as as suffix for a directory. Example `node_modules/` becomes `node_modules/**​/*`.
     */
    suffixDir: '/**/*',
    prefixAny: '**/',
};

let cacheCalls = 0;
let cacheMisses = 0;
let cachePath: PathInterface = defaultPath;
let cacheRoot: string = '<>';
const cache = new Map<GlobPattern, GlobPatternWithRoot>();
const debugCache = false;

/**
 * This function tries its best to determine if `fileOrGlob` is a path to a file or a glob pattern.
 * @param fileOrGlob - file (with absolute path) or glob.
 * @param root - absolute path to the directory that will be considered the root when testing the glob pattern.
 * @param path - optional node path methods - used for testing
 */
export function fileOrGlobToGlob(
    fileOrGlob: string | GlobPattern,
    root: string,
    path: PathInterface = defaultPath,
): GlobPatternWithRoot {
    if (cacheRoot !== root || cachePath !== path) {
        cache.clear();
        cacheCalls = 0;
        cacheMisses = 0;
        cacheRoot = root;
        cachePath = path;
    }
    ++cacheCalls;
    debugCache &&
        !(cacheCalls & 0x7) &&
        console.error('cache miss rate: %d%% cache size: %d', (cacheMisses / cacheCalls) * 100, cache.size);
    const found = cache.get(fileOrGlob);
    if (found) return found;
    ++cacheMisses;
    const pattern = _fileOrGlobToGlob(fileOrGlob, root, path);
    cache.set(fileOrGlob, pattern);
    return pattern;
}

/**
 * This function tries its best to determine if `fileOrGlob` is a path to a file or a glob pattern.
 * @param fileOrGlob - file (with absolute path) or glob.
 * @param root - absolute path to the directory that will be considered the root when testing the glob pattern.
 * @param path - optional node path methods - used for testing
 */
function _fileOrGlobToGlob(
    fileOrGlob: string | GlobPattern,
    root: string,
    path: PathInterface = defaultPath,
): GlobPatternWithRoot {
    const toForwardSlash = path.sep === '\\' ? (p: string) => p.replaceAll('\\', '/') : (p: string) => p;
    const builder = urlBuilder(path);
    fileOrGlob = typeof fileOrGlob === 'string' ? toForwardSlash(fileOrGlob) : fileOrGlob;
    const rootUrl = builder.toFileDirURL(root);

    // Normalize root
    root = builder.urlToFilePathOrHref(rootUrl);

    const pattern = toGlobPatternWithRoot(fileOrGlob, root, builder);

    // if (root.includes(GlobPlaceHolders.cwd) || pattern.root.includes(GlobPlaceHolders.cwd)) {
    //     console.warn('fileOrGlobToGlob: root or pattern contains ${cwd}', { root, pattern, fileOrGlob });
    // }

    return pattern;
}

function toGlobPatternWithRoot(glob: GlobPattern, root: string, builder: FileUrlBuilder): GlobPatternWithRoot {
    function toPattern() {
        if (isGlobPatternWithRoot(glob)) return fixPatternRoot({ ...glob }, builder);
        const rootUrl = builder.toFileDirURL(root);
        if (typeof glob === 'string') return filePathOrGlobToGlob(glob, rootUrl, builder);
        const pattern = { isGlobalPattern: isGlobalGlob(glob.glob), ...glob, root: glob.root ?? root };
        fixPatternRoot(pattern, builder);
        // pattern.glob might still be a file or a relative glob pattern.
        fixPatternGlob(pattern, builder);
        return pattern;
    }
    const pattern = toPattern();

    const placeHolder = leadingPlaceHolder(pattern.glob);
    if (placeHolder) {
        pattern.root = placeHolder;
        pattern.glob = pattern.glob.slice(placeHolder.length);
    }

    return pattern;
}

export function isGlobPatternWithOptionalRoot(g: GlobPattern): g is GlobPatternWithOptionalRoot {
    return typeof g !== 'string' && typeof g.glob === 'string';
}

export function isGlobPatternWithRoot(g: GlobPattern): g is GlobPatternWithRoot {
    if (typeof g === 'string') return false;
    return typeof g.root === 'string' && 'isGlobalPattern' in g;
}

export function isGlobPatternNormalized(g: GlobPattern | GlobPatternNormalized): g is GlobPatternNormalized {
    if (!isGlobPatternWithRoot(g)) return false;

    const gr = g as GlobPatternNormalized;
    return 'rawGlob' in gr && 'rawRoot' in gr && typeof gr.rawGlob === 'string';
}

export function isGlobPatternNormalizedToRoot(
    g: GlobPattern | GlobPatternNormalized,
    options: NormalizeOptions,
): g is GlobPatternNormalized {
    if (!isGlobPatternNormalized(g)) return false;
    return g.root === options.root;
}

function urlBuilder(path: PathInterface = defaultPath): FileUrlBuilder {
    return path === defaultPath ? fileUrlBuilder : new FileUrlBuilder({ path });
}

/**
 * @param pattern glob pattern
 * @param nested when true add `**​/<glob>/​**`
 * @param extendNested when nested, also match the files beneath `<glob>`.
 * @returns the set of matching globs.
 */
function normalizePattern(pattern: string, nested: boolean, extendNested: boolean): string[] {
    pattern = pattern.replace(/^(!!)+/, '');
    const isNeg = pattern.startsWith('!');
    const prefix = isNeg ? '!' : '';
    pattern = isNeg ? pattern.slice(1) : pattern;
    const patterns = nested ? normalizePatternNested(pattern, extendNested) : normalizePatternGeneral(pattern);
    return patterns.map((p) => prefix + p);
}

function normalizePatternNested(pattern: string, extendNested: boolean): string[] {
    // no slashes will match files names or folders
    if (!pattern.includes('/')) {
        if (pattern === '**') return ['**'];
        return extendNested ? ['**/' + pattern, '**/' + pattern + '/**'] : ['**/' + pattern];
    }
    const hasLeadingSlash = pattern.startsWith('/');
    pattern = hasLeadingSlash ? pattern.slice(1) : pattern;

    if (pattern.endsWith('/')) {
        // See: https://git-scm.com/docs/gitignore#_pattern_format
        // if it only has a trailing slash, allow matching against a nested directory.
        return hasLeadingSlash || pattern.slice(0, -1).includes('/') ? [pattern + '**/*'] : ['**/' + pattern + '**/*'];
    }

    if (pattern.endsWith('**')) {
        // `<dir>/**` also matches a file named `<dir>`, `<dir>/**/*` does not.
        return extendNested || !pattern.endsWith('/**') ? [pattern] : [pattern + '/*'];
    }

    return extendNested ? [pattern, pattern + '/**'] : [pattern];
}

function normalizePatternGeneral(pattern: string): [string] {
    pattern = pattern.startsWith('/') ? pattern.slice(1) : pattern;
    pattern = pattern.endsWith('/') ? pattern + '**/*' : pattern;
    return [pattern];
}

export interface NormalizeOptions {
    /**
     * Indicates that the glob should be modified to match nested patterns.
     *
     * Example: `node_modules` becomes `**​/node_modules/​**`, `**​/node_modules`, and `node_modules/​**`
     */
    nested: boolean;
    /**
     * When `nested` is true, extend a glob to also match the files nested beneath a folder with that name.
     *
     * Example: `examples.ts` becomes `**​/examples.ts` and `**​/examples.ts/**` when `true`, and only
     * `**​/examples.ts` when `false`. `src/**` becomes `src/**​/*` when `false`.
     *
     * @default true
     */
    extendNested?: boolean | undefined;
    /**
     * This is the root to use for the glob if the glob does not already contain one.
     * It is also the replacement for `${root}` in either the root or in the glob.
     */
    root: string;

    /**
     * This is the replacement for `${cwd}` in either the root or in the glob.
     */
    cwd?: string;

    /**
     * Optional path interface for working with paths.
     */
    nodePath?: PathInterface;
}

/**
 *
 * @param patterns - glob patterns to normalize.
 * @param options - Normalization options.
 */
export function normalizeGlobPatterns(patterns: GlobPattern[], options: NormalizeOptions): GlobPatternNormalized[] {
    function* normalize() {
        for (const glob of patterns) {
            if (isGlobPatternNormalized(glob)) {
                yield isGlobPatternNormalizedToRoot(glob, options)
                    ? glob
                    : normalizeGlobToRoot(glob, options.root, options.nodePath || defaultPath);
                continue;
            }
            yield* normalizeGlobPattern(glob, options);
        }
    }

    return [...normalize()];
}

export function normalizeGlobPattern(g: GlobPattern, options: NormalizeOptions): GlobPatternNormalized[] {
    const { root, nodePath: path = defaultPath, nested, extendNested = true } = options;
    const builder = urlBuilder(path);
    const cwd = options.cwd ?? path.resolve();
    const cwdUrl = builder.toFileDirURL(cwd);
    const rootUrl = builder.toFileDirURL(root, cwdUrl);

    const gIsGlobalPattern = isGlobPatternWithRoot(g) ? g.isGlobalPattern : undefined;
    g = !isGlobPatternWithOptionalRoot(g) ? { glob: g } : g;

    const gr = { ...g, root: g.root ?? root };

    const rawRoot = gr.root;
    const rawGlob = g.glob;

    gr.glob = trimGlob(g.glob);
    const globPlaceHolder = leadingPlaceHolder(gr.glob);
    if (globPlaceHolder) {
        gr.glob = gr.glob.slice(globPlaceHolder.length);
        gr.root = globPlaceHolder;
    }
    const rootPlaceHolder = leadingPlaceHolder(gr.root);
    if (rootPlaceHolder) {
        const relRoot = './' + gr.root.slice(rootPlaceHolder.length);
        const r = builder.toFileDirURL(relRoot, rootPlaceHolder === GlobPlaceHolders.root ? rootUrl : cwdUrl);
        // `${cwd}/dir` becomes `.//dir`. The URL has already resolved `.` and `..`.
        r.pathname = r.pathname.replaceAll(/\/{2,}/g, '/');
        gr.root = builder.urlToFilePathOrHref(r);
    }
    const isGlobalPattern = gIsGlobalPattern ?? isGlobalGlob(gr.glob);
    gr.root = builder.urlToFilePathOrHref(builder.toFileDirURL(gr.root, rootUrl));

    const globs = normalizePattern(gr.glob, nested, extendNested);
    return globs.map((glob) => ({ ...gr, glob, rawGlob, rawRoot, isGlobalPattern }));
}

/**
 * Try to adjust the root of a glob to match a new root. If it is not possible, the original glob is returned.
 * Note: this does NOT generate absolutely correct glob patterns. The results are intended to be used as a
 * first pass only filter. Followed by testing against the original glob/root pair.
 * @param glob - glob to map
 * @param root - new root to use if possible
 * @param path - Node Path modules to use (testing only)
 */
export function normalizeGlobToRoot<Glob extends GlobPatternWithRoot>(
    glob: Glob,
    root: string,
    path: PathInterface,
): Glob {
    const builder = urlBuilder(path);
    glob = { ...glob };
    fixPatternRoot(glob, builder);
    const rootURL = builder.toFileDirURL(root);
    root = builder.urlToFilePathOrHref(rootURL);

    if (glob.root === root) {
        return glob;
    }

    const globRootUrl = builder.toFileDirURL(glob.root);
    const relFromRootToGlob = builder.relative(rootURL, globRootUrl);

    if (!relFromRootToGlob) {
        return glob;
    }

    if (glob.isGlobalPattern) {
        return { ...glob, root };
    }

    const relFromGlobToRoot = builder.relative(globRootUrl, rootURL);
    const globIsUnderRoot = isRelativeValueNested(relFromRootToGlob);
    const rootIsUnderGlob = isRelativeValueNested(relFromGlobToRoot);

    // Root and Glob are not in the same part of the directory tree.
    if (!globIsUnderRoot && !rootIsUnderGlob) {
        return glob;
    }

    const isNeg = glob.glob.startsWith('!');
    const g = isNeg ? glob.glob.slice(1) : glob.glob;
    const prefix = isNeg ? '!' : '';

    // prefix with root
    if (globIsUnderRoot) {
        const relGlob = relFromRootToGlob;

        return {
            ...glob,
            glob: prefix + globInFolder(relGlob, g),
            root,
        };
    }

    // The root is under the glob root
    // The more difficult case, the glob is higher than the root
    // A best effort is made, but does not do advanced matching.
    const rebasedGlob = rebaseGlob(g, nRel(relFromRootToGlob), nRel(relFromGlobToRoot));

    return rebasedGlob ? { ...glob, glob: prefix + rebasedGlob, root } : glob;
}

function nRel(rel: string): string {
    return rel.endsWith('/') ? rel : rel + '/';
}

export function isRelativeValueNested(rel: string): boolean {
    return !rel || !(rel === '..' || rel.startsWith('../') || rel.startsWith('/'));
}

/**
 * Rebase a glob string to a new root.
 * @param glob - glob string
 * @param fromRootToGlob - relative path from root to globRoot
 * @param fromGlobToRoot - relative path from globRoot to root
 */
export function rebaseGlob(glob: string, fromRootToGlob: string, fromGlobToRoot: string): string {
    if (!fromGlobToRoot || fromGlobToRoot === '/') return glob;
    if (fromRootToGlob.startsWith('../') && !fromGlobToRoot.startsWith('../') && glob.startsWith('**')) return glob;
    fromRootToGlob = nRel(fromRootToGlob);
    fromGlobToRoot = nRel(fromGlobToRoot);

    const relToParts = fromRootToGlob.split('/');
    const relFromParts = fromGlobToRoot.split('/');

    // console.warn('rebaseGlob 1: %o', { glob, fromRootToGlob, fromGlobToRoot, relToParts, relFromParts });

    const globToRoot = escapeGlobPath(fromGlobToRoot);
    if (glob.startsWith(globToRoot) && fromRootToGlob === '../'.repeat(relToParts.length - 1)) {
        return glob.slice(globToRoot.length);
    }

    const lastRelIdx = relToParts.findIndex((s) => s !== '..');
    const lastRel = lastRelIdx < 0 ? relToParts.length : lastRelIdx;
    const globParts = [...relToParts.slice(lastRel).filter((a) => a), ...glob.split('/')];
    relToParts.length = lastRel;

    // console.warn('rebaseGlob 2: %o', { glob, fromRootToGlob, fromGlobToRoot, globParts, relToParts, relFromParts });

    if (fromRootToGlob.startsWith('../') && relFromParts.length !== relToParts.length + 1) {
        return fromRootToGlob + (glob.startsWith('/') ? glob.slice(1) : glob);
    }

    // console.warn('rebaseGlob 3: %o', { glob, fromRootToGlob, fromGlobToRoot, globParts, relToParts, relFromParts });

    for (let i = 0; i < relFromParts.length && i < globParts.length; ++i) {
        const relSeg = relFromParts[i];
        const globSeg = globParts[i];
        // the empty segment due to the end relGlob / allows for us to test against an empty segment.
        if (!relSeg || globSeg === '**') {
            return globParts.slice(i).join('/');
        }
        if (escapeGlobPath(relSeg) !== globSeg && globSeg !== '*') {
            break;
        }
    }
    return fromRootToGlob + (glob.startsWith('/') ? glob.slice(1) : glob);
}

/**
 * Trims any trailing spaces, tabs, line-feeds, new-lines, and comments
 * @param glob - glob string
 * @returns trimmed glob
 */
export function trimGlob(glob: string): string {
    glob = globRemoveComment(glob);
    glob = trimGlobLeft(glob);
    glob = trimGlobRight(glob);
    return glob;
}

function globRemoveComment(glob: string): string {
    return glob.replace(/(?<=^|\s)#.*/, '');
}

const spaces: Record<string, true> = {
    ' ': true,
    '\t': true,
    '\n': true,
    '\r': true,
};

/**
 * Trim any trailing spaces, tabs, line-feeds, or new-lines
 * Handles a trailing \<space>
 * @param glob - glob string
 * @returns glob string with space to the right removed.
 */
function trimGlobRight(glob: string): string {
    const lenMin1 = glob.length - 1;
    let i = lenMin1;
    while (i >= 0 && glob[i] in spaces) {
        --i;
    }
    if (glob[i] === '\\') {
        ++i;
    }
    ++i;
    return i ? glob.slice(0, i) : '';
}

/**
 * Trim any leading spaces, tabs, line-feeds, or new-lines
 * @param glob - any string
 * @returns string with leading spaces removed.
 */
function trimGlobLeft(glob: string): string {
    return glob.trimStart();
}

/**
 * Test if a glob pattern has a leading `**`.
 * @param glob - the glob
 * @returns true if the glob pattern starts with `**`
 */
function isGlobalGlob(glob: string): boolean {
    return isGlobalPatternRegExp.test(glob);
}

function hasGlobCharacters(glob: string): boolean {
    return hasGlobCharactersRegExp.test(glob);
}

/**
 * Split a glob into a path and a glob portion.
 */
interface SplitGlob {
    /**
     * the leading path portion of a glob
     * it does not contain any glob characters.
     */
    path: string | undefined;
    /**
     * The glob portion of the glob.
     */
    glob: string;
}

function isGlobPart(part: string): boolean {
    if (globPlaceHolders.includes(part)) return false;
    return hasGlobCharacters(part);
}

/**
 * @returns the placeholder that `value` starts with, if any.
 */
function leadingPlaceHolder(value: string): string | undefined {
    return globPlaceHolders.find((placeHolder) => value.startsWith(placeHolder));
}

/**
 * Split a glob into a path and a glob portion.
 * The path portion does not contain any glob characters.
 * Path might be empty. The glob portion should always be non-empty.
 * @param glob - glob string pattern
 * @returns
 */
function splitGlob(glob: string): SplitGlob {
    const parts = glob.split('/');

    const p = parts.findIndex(isGlobPart);
    const s = p < 0 ? parts.length - 1 : p;
    return createSplitGlob(s ? parts.slice(0, s).join('/') + '/' : undefined, parts.slice(s).join('/'));
}

/**
 * Split a glob into a path and a glob portion.
 * The path portion does not contain any glob characters.
 * Path might be empty. The glob portion should always be non-empty.
 * @param glob - glob string pattern
 * @param relOnly - Indicates that only `..` and `.` path segments are considered for the path.
 * @returns
 */
function splitGlobRel(glob: string): SplitGlob {
    const parts = glob.split('/');

    if (!parts.includes('..') && !parts.includes('.')) return { path: undefined, glob };

    const firstGlobPartIdx = parts.findIndex(isGlobPart);
    const lastRelIdx = Math.max(parts.lastIndexOf('..'), parts.lastIndexOf('.'));

    const p = firstGlobPartIdx >= 0 ? Math.min(firstGlobPartIdx, lastRelIdx + 1) : lastRelIdx + 1;
    const s = p < 0 ? parts.length - 1 : p;
    return createSplitGlob(s ? parts.slice(0, s).join('/') + '/' : undefined, parts.slice(s).join('/'));
}

function createSplitGlob(path: string | undefined, glob: string): SplitGlob {
    glob = path ? '/' + glob : glob;
    glob = glob.startsWith('/**') ? glob.slice(1) : glob;
    return { path, glob };
}

function rootToUrl(root: string, builder: FileUrlBuilder): URL {
    if (root.startsWith(GlobPlaceHolders.cwd)) {
        return new URL(builder.normalizeFilePathForUrl(root.replace(GlobPlaceHolders.cwd, '.')), builder.cwd);
    }

    return builder.toFileDirURL(root);
}

function fixPatternRoot(glob: GlobPatternWithRoot, builder: FileUrlBuilder): GlobPatternWithRoot {
    // Gets resolved later.
    if (leadingPlaceHolder(glob.root)) {
        return glob;
    }

    glob.root = builder.urlToFilePathOrHref(rootToUrl(glob.root, builder));
    return glob;
}

/**
 * Adjust the glob pattern in case it is a file or a relative glob.
 * @param glob
 * @param builder
 * @returns
 */
function fixPatternGlob(glob: GlobPatternWithRoot, builder: FileUrlBuilder): void {
    const rootURL = builder.toFileURL(glob.root);

    const split = splitGlobRel(glob.glob);
    glob.glob = split.glob;
    if (split.path !== undefined) {
        const relRootPath = split.path.startsWith('/') ? '.' + split.path : split.path;
        glob.root = builder.urlToFilePathOrHref(builder.toFileDirURL(relRootPath, glob.root));
    }
    fixPatternRelativeToRoot(glob, rootURL, builder);
}

function fixPatternRelativeToRoot(glob: GlobPatternWithRoot, root: URL, builder: FileUrlBuilder): void {
    if (leadingPlaceHolder(glob.root)) return;

    const rel = builder.relative(root, builder.toFileDirURL(glob.root));
    if (rel.startsWith('/') || rel.startsWith('../')) return;
    glob.root = builder.urlToFilePathOrHref(root);
    glob.glob = rel + glob.glob;
}

function filePathOrGlobToGlob(filePathOrGlob: string, root: URL, builder: FileUrlBuilder): GlobPatternWithRoot {
    const isGlobalPattern = isGlobalGlob(filePathOrGlob);
    const isAbsolute = builder.isAbsolute(filePathOrGlob);
    const { path, glob } = isAbsolute ? splitGlob(filePathOrGlob) : splitGlobRel(filePathOrGlob);
    const url = builder.toFileDirURL(path || './', root);
    return { root: builder.urlToFilePathOrHref(url), glob, isGlobalPattern };
}

/**
 * Escape the glob symbols in a file path, so a glob made from it matches only that path.
 *
 * For example, the parentheses in `docs (old)` are escaped, so the glob does not also match `docs old`. To make a
 * glob that matches inside a folder, use {@link globInFolder}.
 *
 * @param path - a file path that uses `/` as the separator.
 * @returns the path with its glob symbols escaped.
 */
export function escapeGlobPath(path: string): string {
    // Each symbol becomes a character class, such as `[(]`, because on Windows a `\` in a glob is turned into `/`.
    // - A `]` needs no escape once every `[` is escaped.
    // - `!`, `+`, and `@` are symbols only before `(`, except a `!` at the start, which negates the glob.
    // - A `#` after a space would start a comment.
    // - Whitespace at the start or the end would be trimmed.
    return path
        .replaceAll(/[()[{}*?|#]/g, '[$&]')
        .replaceAll('\\', '[\\\\]')
        .replace(/^!/, '@(!)')
        .replace(/^\s/, '[$&]')
        .replace(/\s$/, '[$&]');
}

/**
 * Join a folder path and a glob, with the folder's glob symbols escaped.
 *
 * For example, `globInFolder('src/components', '*.ts')` gives `src/components/*.ts`. In a folder named `docs (old)`,
 * the parentheses are escaped, so the glob matches only inside that folder and not inside `docs old`.
 *
 * @param folder - a folder path that uses `/` as the separator. An empty path gives the glob unchanged.
 * @param glob - the glob to join to the folder.
 * @returns the joined glob.
 */
export function globInFolder(folder: string, glob: string): string {
    if (!folder) return glob;
    const prefix = escapeGlobPath(folder.endsWith('/') ? folder.slice(0, -1) : folder);
    return prefix + '/' + glob.replace(/^\.?\//, '');
}

/**
 * Returns the glob unchanged.
 *
 * It used to work around a picomatch bug with folder names such as `constructor`. picomatch has fixed the bug, so
 * the glob can be passed to picomatch as it is.
 *
 * @deprecated No longer needed. Pass the glob directly. It will be removed in a future major version.
 * @param glob - a glob pattern.
 * @returns the same glob.
 */
export function workaroundPicomatchBug(glob: string): string {
    return glob;
}

export const __testing__ = {
    rebaseGlob,
    trimGlob,
    isGlobalGlob,
};
