import { FileUrlBuilder } from '@cspell/url';
import pm from 'picomatch';

import {
    defaultPath,
    GlobPatterns,
    isRelativeValueNested,
    normalizeGlobPatterns,
    normalizeGlobToRoot,
} from './globHelper.ts';
import type {
    GlobMatch,
    GlobPattern,
    GlobPatternNormalized,
    GlobPatternWithRoot,
    PathInterface,
} from './GlobMatcherTypes.ts';

// cspell:ignore fname

type Optional<T> = {
    [P in keyof T]?: T[P] | undefined;
};

export type GlobMatchOptions = Optional<NormalizedGlobMatchOptions>;

export type MatcherMode = 'exclude' | 'include';

const traceMode = false;

interface NormalizedGlobMatchOptions {
    /**
     * The matcher has two modes (`include` or `exclude`) that impact how globs behave.
     *
     * `include` - designed for searching for file. By default it matches a sub-set of file.
     *   In include mode, the globs need to be more explicit to match.
     * - `dot` is by default false.
     * - `nested` is by default false.
     *
     * `exclude` - designed to emulate `.gitignore`. By default it matches a larger range of files.
     * - `dot` is by default true.
     * - `nested` is by default true.
     *
     * @default: 'exclude'
     */
    mode: MatcherMode;

    /**
     * The default directory from which a glob is relative.
     * Any globs that are not relative to the root will ignored.
     *
     * A glob or a glob root that starts with `${root}` is relative to this directory.
     * @default: process.cwd()
     */
    root: string;

    /**
     * The directory to use as the current working directory.
     * @default: process.cwd();
     */
    cwd: string;

    /**
     * Allows matching against directories with a leading `.`.
     *
     * @default: mode == 'exclude'
     */
    dot: boolean;

    /**
     * Allows matching against nested directories or files without needing to add `**`
     *
     * @default: mode == 'exclude'
     */
    nested: boolean;

    /**
     * When `nested` is enabled, extend a glob to also match the files nested beneath a folder with that name.
     *
     * - `true`: `examples.ts` matches a file or folder named `examples.ts` and the files beneath it.
     * - `false`: a glob matches only the path it names. `examples.ts` matches only a file named `examples.ts`, and
     *   `src/**` matches only the files beneath `src`.
     *
     * It has no effect when `nested` is disabled.
     *
     * @default true
     */
    extendNested: boolean;

    /**
     * Mostly used for testing purposes. It allows explicitly specifying `path.win32` or `path.posix`.
     *
     * @default: require('path')
     */
    nodePath: PathInterface;

    /**
     * Disable brace matching, so that `{a,b}` and `{1..3}` would be treated as literal characters.
     *
     * @default false
     */
    nobrace?: boolean | undefined; // cspell:ignore nobrace
}

let idGlobMatcher = 0;

export class GlobMatcher {
    /**
     * @param filename full path of file to match against.
     * @returns a GlobMatch - information about the match.
     */
    readonly matchEx: (filename: string) => GlobMatch;
    readonly path: PathInterface;
    readonly patterns: GlobPatternWithRoot[];
    readonly patternsNormalizedToRoot: GlobPatternNormalized[];
    /**
     * path or href of the root directory.
     */
    readonly root: string;
    readonly dot: boolean;
    readonly options: NormalizedGlobMatchOptions;

    /**
     * Instance ID
     */
    readonly id: number;

    /**
     * Construct a `.gitignore` emulator
     * @param patterns - the contents of a `.gitignore` style file or an array of individual glob rules.
     * @param root - the working directory
     */
    constructor(patterns: GlobPattern | GlobPattern[], root?: string | URL, nodePath?: PathInterface);

    /**
     * Construct a `.gitignore` emulator
     * @param patterns - the contents of a `.gitignore` style file or an array of individual glob rules.
     * @param options - to set the root and other options
     */
    constructor(patterns: GlobPattern | GlobPattern[], options?: GlobMatchOptions);
    constructor(patterns: GlobPattern | GlobPattern[], rootOrOptions?: string | URL | GlobMatchOptions);

    constructor(
        patterns: GlobPattern | GlobPattern[],
        rootOrOptions?: string | URL | GlobMatchOptions,
        _nodePath?: PathInterface,
    ) {
        this.id = idGlobMatcher++;

        // traceMode && console.warn('GlobMatcher(%d)', this.id, new Error('trace'));

        const options =
            typeof rootOrOptions === 'string' || rootOrOptions instanceof URL
                ? { root: rootOrOptions.toString() }
                : (rootOrOptions ?? {});
        const mode = options.mode ?? 'exclude';
        const isExcludeMode = mode !== 'include';
        const nodePath = options.nodePath ?? _nodePath ?? defaultPath;
        this.path = nodePath;
        const cwd = options.cwd ?? nodePath.resolve();
        const dot = options.dot ?? isExcludeMode;
        const nested = options.nested ?? isExcludeMode;
        const extendNested = options.extendNested ?? true;
        const nobrace = options.nobrace;
        const root = options.root ?? nodePath.resolve();
        const builder = new FileUrlBuilder({ path: nodePath });

        const rootURL = builder.toFileDirURL(root);
        const normalizedRoot = builder.urlToFilePathOrHref(rootURL);

        this.options = { root: normalizedRoot, dot, nodePath, nested, extendNested, mode, nobrace, cwd };

        patterns = Array.isArray(patterns)
            ? patterns
            : typeof patterns === 'string'
              ? patterns.split(/\r?\n/g)
              : [patterns];
        const globPatterns = normalizeGlobPatterns(patterns, this.options);

        this.patternsNormalizedToRoot = globPatterns
            .map((g) => normalizeGlobToRoot(g, normalizedRoot, nodePath))
            // Only keep globs that do not match the root when using exclude mode.
            .filter((g) => builder.relative(builder.toFileDirURL(g.root), rootURL) === '');

        this.patterns = globPatterns;
        this.root = normalizedRoot;
        this.dot = dot;
        this.matchEx = buildMatcherFn(this.id, globPatterns, this.options);
    }

    /**
     * Check to see if a filename matches any of the globs.
     * If filename is relative, it is considered relative to the root.
     * If filename is absolute and contained within the root, it will be made relative before being tested for a glob match.
     * If filename is absolute and not contained within the root, it will be tested as is.
     * @param filename full path of the file to check.
     */
    match(filename: string): boolean {
        return this.matchEx(filename).matched;
    }
}

type GlobMatchFn = (filename: string) => GlobMatch;

interface GlobRule {
    /** The pattern */
    pattern: GlobPatternNormalized;
    /**
     * Index of the glob in the list.
     */
    index: number;
    /**
     * Is a negated pattern
     */
    isNeg: boolean;
    /**
     * the glob converted to a regexp.
     */
    reg: RegExp;
    fn: (filename: string) => boolean;
}

/**
 * This function attempts to emulate .gitignore functionality as much as possible.
 *
 * The resulting matcher function: (filename: string) => GlobMatch
 *
 * If filename is relative, it is considered relative to the root.
 * If filename is absolute and contained within the root, it will be made relative before being tested for a glob match.
 * If filename is absolute and not contained within the root, it will return a GlobMatchNoRule.
 *
 * @param patterns - the contents of a .gitignore style file or an array of individual glob rules.
 * @param options - defines root and other options
 * @returns a function given a filename returns true if it matches.
 */
function buildMatcherFn(
    _id: number,
    patterns: GlobPatternNormalized[],
    options: NormalizedGlobMatchOptions,
): GlobMatchFn {
    // outputBuildMatcherFnPerfData(_id, patterns, options);
    const { nodePath, dot, nobrace } = options;
    const builder = new FileUrlBuilder({ path: nodePath });
    // `posix: true` makes `[!a]` a negated bracket expression, like `.gitignore` and shell globs.
    const makeReOptions = { dot, nobrace, posix: true };
    const suffixDir = GlobPatterns.suffixDir;
    const rules: GlobRule[] = patterns
        .map((pattern, index) => ({ pattern, index }))
        .filter((r) => !!r.pattern.glob)
        .filter((r) => !r.pattern.glob.startsWith('#'))
        .map(({ pattern, index }) => {
            const matchNeg = pattern.glob.match(/^!/);
            const glob = pattern.glob.replace(/^!/, '');
            const isNeg = (matchNeg && matchNeg[0].length & 1 && true) || false;
            const reg = pm.makeRe(glob, makeReOptions);
            const fn = pattern.glob.endsWith(suffixDir)
                ? (filename: string) => {
                      // Note: this is a hack to get around the limitations of globs.
                      // We want to match a filename with a trailing slash, but micromatch does not support it.
                      // So it is necessary to pretend that the filename has a space at the end.
                      return reg.test(filename) || (filename.endsWith('/') && reg.test(filename + ' '));
                  }
                : (filename: string) => {
                      return reg.test(filename);
                  };
            return { pattern, index, isNeg, fn, reg };
        });
    const mapRoots = new Map<string, URL>();

    // const negRegEx = negRules.map((r) => r.reg).map((r) => r.toString());
    // const posRegEx = posRules.map((r) => r.reg).map((r) => r.toString());

    // console.error('buildMatcherFn %o', { negRegEx, posRegEx, stack: new Error().stack });

    // const negReg = joinRegExp(negRegEx);
    // const posReg = joinRegExp(posRegEx);

    const fn: GlobMatchFn = (filename: string) => {
        const fileUrl = builder.toFileURL(filename);
        const relFilePathname = builder.relative(new URL('file:///'), fileUrl);
        let lastRoot = new URL('placeHolder://');
        let lastRel = '';

        function rootToUrl(root: string): URL {
            const found = mapRoots.get(root);
            if (found) return found;
            const url = builder.toFileDirURL(root);
            mapRoots.set(root, url);
            return url;
        }

        function relativeToRoot(root: URL) {
            if (root.href !== lastRoot.href) {
                lastRoot = root;
                lastRel = builder.relative(root, fileUrl);
            }
            return lastRel;
        }

        function testRules(): GlobMatch | undefined {
            let result: GlobMatch | undefined;
            let lastMatchedPattern: GlobPatternNormalized | undefined;
            for (const rule of rules) {
                const pattern = rule.pattern;
                const root = pattern.root;
                const rootURL = rootToUrl(root);
                const isRelPat = !pattern.isGlobalPattern;
                let fname = relFilePathname;
                if (isRelPat) {
                    const relPathToFile = relativeToRoot(rootURL);
                    if (!isRelativeValueNested(relPathToFile)) {
                        continue;
                    }
                    fname = relPathToFile;
                }
                let isMatch = rule.fn(fname);
                if (!isMatch && !isRelPat && !dot) {
                    // A dot folder above the root blocks `**` from matching the absolute path.
                    const relPathToFile = relativeToRoot(rootURL);
                    isMatch = isRelativeValueNested(relPathToFile) && rule.fn(relPathToFile);
                }
                if (
                    isMatch &&
                    (pattern.rawRoot !== lastMatchedPattern?.rawRoot || pattern.rawGlob !== lastMatchedPattern?.rawGlob)
                ) {
                    result = {
                        matched: !rule.isNeg,
                        glob: pattern.glob,
                        root,
                        pattern,
                        index: rule.index,
                        isNeg: rule.isNeg,
                    };
                    lastMatchedPattern = pattern;
                }
            }
            return result;
        }

        const result = testRules() || { matched: false };
        traceMode && logMatchTest(_id, filename, result);
        return result;
    };
    return fn;
}

function logMatchTest(id: number, filename: string, match: GlobMatch) {
    console.warn('%s;%d;%s', filename, id, JSON.stringify(match.matched));
}

// function outputBuildMatcherFnPerfData(patterns: GlobPatternWithRoot[], options: NormalizedGlobMatchOptions) {
//     console.warn(
//         JSON.stringify({
//             options: {
//                 ...options,
//                 nodePath: undefined,
//                 root: Path.relative(process.cwd(), options.root),
//                 cwd: Path.relative(process.cwd(), options.cwd),
//             },
//             patterns: patterns.map(({ glob, root, isGlobalPattern }) => ({
//                 glob,
//                 root: isGlobalPattern ? undefined : Path.relative(process.cwd(), root),
//             })),
//         }) + ',',
//     );
// }
