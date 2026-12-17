import { toFileDirURL, toFilePathOrHref, toFileURL, urlDirname } from '@cspell/url';
import type { GlobMatch, GlobMatchRule, GlobPatternNormalized, GlobPatternWithRoot } from 'cspell-glob';
import { GlobMatcher } from 'cspell-glob';
import type { VFileSystem } from 'cspell-io';
import { getDefaultVirtualFs } from 'cspell-io';

import { isDefined, isParentOf, makeRelativeTo } from './utils.js';

export interface IsIgnoredExResult {
    glob: string | undefined;
    root: string | undefined;
    matched: boolean;
    gitIgnoreFile: string;
    line: number | undefined;
}

interface DirRule {
    pattern: GlobPatternNormalized;
    matcher: GlobMatcher;
    base?: GlobMatcher;
}

/**
 * Represents an instance of a .gitignore file.
 */
export class GitIgnoreFile {
    constructor(
        readonly matcher: GlobMatcher,
        readonly gitignore: string | URL,
    ) {}

    get root(): string {
        return this.matcher.root;
    }

    isIgnored(file: string | URL): boolean {
        return this.matcher.match(file.toString());
    }

    isIgnoredEx(file: string | URL): IsIgnoredExResult {
        return this.toResult(this.matcher.matchEx(file.toString()));
    }

    /**
     * Find the decision of the last matching rule that can apply to the path.
     * - Directory-only rules (ending with `/`) are not considered when the path is a file.
     * - A rule ending with `/**` is not considered for the directory it is based on,
     *   git does not match `dir/**` against `dir` itself, only against what is in it.
     * - Only the path itself is matched, not what is below it. The folders above a file are checked by the caller.
     * @param isDir - the path is a directory (it ends with `/`).
     * @returns the decision and the rule that made it, or `undefined` if no rule applies.
     *   `ignored` is `false` if the last rule re-includes the path (a negated rule).
     */
    findDecision(file: string | URL, isDir = false): { ignored: boolean; result: IsIgnoredExResult } | undefined {
        const href = file.toString();
        if (isDir) return this.#findDirDecision(href);
        const m = (this.#fileMatcher ??= this.#filteredMatcher((p) => !p.rawGlob.endsWith('/'))).matchEx(href);
        if (m.matched) return { ignored: true, result: this.toResult(m) };
        const rule: Partial<GlobMatchRule> = m;
        return rule.isNeg ? { ignored: false, result: this.toResult(m) } : undefined;
    }

    #findDirDecision(href: string): { ignored: boolean; result: IsIgnoredExResult } | undefined {
        const rules = (this.#dirRules ??= (this.matcher.patterns as GlobPatternNormalized[])
            .filter((p) => !isGeneratedDescendantRule(p))
            .map((pattern) => this.#toDirRule(pattern)));
        const name = href.replace(/\/$/, '');
        for (let i = rules.length - 1; i >= 0; --i) {
            const { pattern, matcher, base } = rules[i];
            const raw = pattern.rawGlob.replace(/^!/, '');
            const recursive = raw.endsWith('/**');
            // Rules for a folder name match the name, `dir/**` rules match the name with the trailing `/`.
            const m = matcher.matchEx(recursive ? href : name);
            const rule: Partial<GlobMatchRule> = m;
            if (!m.matched && !rule.isNeg) continue;
            if (base?.match(name)) continue;
            return { ignored: m.matched, result: this.toResult(m) };
        }
        return undefined;
    }

    #toDirRule(pattern: GlobPatternNormalized): DirRule {
        const root = this.matcher.root;
        const raw = pattern.rawGlob.replace(/^!/, '');
        if (raw.endsWith('/') && pattern.glob.endsWith('/**/*')) {
            // A `dir/` rule only matches the folder itself, not the folders below it.
            const glob = pattern.glob.slice(0, -'/**/*'.length);
            return { pattern, matcher: new GlobMatcher([{ ...pattern, glob }], { root }) };
        }
        const matcher = new GlobMatcher([pattern], { root });
        if (!raw.endsWith('/**')) return { pattern, matcher };
        // The folder a `dir/**` rule is based on, which the rule does not match.
        const glob = pattern.glob.replace(/^!/, '').slice(0, -3);
        return { pattern, matcher, base: new GlobMatcher([{ ...pattern, glob }], { root }) };
    }

    #dirRules: DirRule[] | undefined;

    #filteredMatcher(keep: (p: GlobPatternNormalized) => boolean): GlobMatcher {
        const patterns = (this.matcher.patterns as GlobPatternNormalized[]).filter(
            (p) => !isGeneratedDescendantRule(p) && keep(p),
        );
        return new GlobMatcher(patterns, { root: this.matcher.root });
    }

    #fileMatcher: GlobMatcher | undefined;

    private toResult(m: GlobMatch): IsIgnoredExResult {
        const { matched } = m;
        const partial: Partial<GlobMatchRule> = m;
        const pattern: Partial<GlobPatternNormalized> | undefined = partial.pattern;
        const glob = pattern?.rawGlob ?? partial.glob;
        const root = partial.root;
        const line = pattern?.line;
        return { glob, matched, gitIgnoreFile: toFilePathOrHref(this.gitignore), root, line };
    }

    getGlobPatters(): GlobPatternWithRoot[] {
        return this.matcher.patterns;
    }

    getGlobs(relativeToDir: string | URL): string[] {
        return this.getGlobPatters()
            .map((pat) => globToString(pat, relativeToDir))
            .filter(isDefined);
    }

    static parseGitignore(content: string, gitignoreFilename: string | URL): GitIgnoreFile {
        gitignoreFilename = toFileURL(gitignoreFilename);
        const root = urlDirname(gitignoreFilename).href;
        const options = { root };
        const globs = content
            .split(/\r?\n/g)
            .map((glob, index) => ({
                glob: glob.replace(/^#.*/, ''),
                source: gitignoreFilename.toString(),
                line: index + 1,
            }))
            .filter((g) => !!g.glob);
        const globMatcher = new GlobMatcher(globs, options);
        return new GitIgnoreFile(globMatcher, gitignoreFilename);
    }

    static async loadGitignore(gitignore: string | URL, vfs: VFileSystem): Promise<GitIgnoreFile> {
        gitignore = toFileURL(gitignore);
        const file = await vfs.readFile(gitignore, 'utf8');
        return this.parseGitignore(file.getText(), gitignore);
    }
}

/**
 * A collection of nested GitIgnoreFiles to be evaluated from top to bottom.
 */
export class GitIgnoreHierarchy {
    constructor(readonly gitIgnoreChain: GitIgnoreFile[]) {
        mustBeHierarchical(gitIgnoreChain);
    }

    isIgnored(file: string | URL): boolean {
        return this.findIgnoredBy(file) !== undefined;
    }

    /**
     * Check to see which `.gitignore` file ignored the given file.
     * @param file - fsPath to check.
     * @returns IsIgnoredExResult of the match or undefined if there was no match.
     */
    isIgnoredEx(file: string | URL): IsIgnoredExResult | undefined {
        return this.findIgnoredBy(file);
    }

    /**
     * Find the rule that ignores the file, with git precedence:
     * - a file in an ignored folder is ignored, a rule cannot re-include it.
     * - otherwise the last matching rule of the deepest `.gitignore` file decides.
     * - a `.gitignore` file only applies to paths inside its own folder.
     * @returns the matching (non-negated) rule, or undefined if the file is not ignored.
     */
    private findIgnoredBy(file: string | URL): IsIgnoredExResult | undefined {
        const chain = this.gitIgnoreChain;
        if (!chain.length) return undefined;
        const url = toFileURL(file);
        const roots = chain.map((g) => urlDirname(toFileURL(g.gitignore)).href);
        const rootHref = roots[0];
        const decide = (href: string, isDir = false) => {
            for (let i = chain.length - 1; i >= 0; --i) {
                if (!href.startsWith(roots[i])) continue;
                // A `.gitignore` never decides the folder that contains it.
                if (isDir && href === roots[i]) continue;
                const d = chain[i].findDecision(href, isDir);
                if (d === undefined) continue;
                if (!d.ignored) return undefined;
                // Report the first (top-down) file with a rule that ignores the path.
                for (let j = 0; j < i; ++j) {
                    if (!href.startsWith(roots[j])) continue;
                    if (isDir && href === roots[j]) continue;
                    const u = chain[j].findDecision(href, isDir);
                    if (u?.ignored) return u.result;
                }
                return d.result;
            }
            return undefined;
        };
        const fileHref = url.href;
        let walked = false;
        if (fileHref.startsWith(rootHref)) {
            const parts = fileHref.slice(rootHref.length).split('/');
            let dir = rootHref;
            for (const part of parts.slice(0, -1)) {
                dir += part + '/';
                const r = decide(dir, true);
                if (r) return r;
                walked = dir === fileHref;
            }
        }
        if (fileHref.endsWith('/')) return walked ? undefined : decide(fileHref, true);
        return decide(fileHref);
    }

    getGlobPatters(): GlobPatternWithRoot[] {
        return this.gitIgnoreChain.flatMap((gf) => gf.getGlobPatters());
    }

    getGlobs(relativeTo: string): string[] {
        return this.gitIgnoreChain.flatMap((gf) => gf.getGlobs(relativeTo));
    }
}

export async function loadGitIgnore(dir: string | URL, vfs?: VFileSystem): Promise<GitIgnoreFile | undefined> {
    dir = toFileDirURL(dir);
    if (!dir.pathname.startsWith('/')) return undefined;
    vfs ??= getDefaultVirtualFs().getFS(dir);
    const file = new URL('.gitignore', dir);
    try {
        return await GitIgnoreFile.loadGitignore(file, vfs);
    } catch {
        return undefined;
    }
}

/**
 * A rule such as `foo` also gets a generated rule for what is below `foo`. This finds that generated rule.
 */
function isGeneratedDescendantRule(p: GlobPatternNormalized): boolean {
    return p.glob.replace(/^!/, '').endsWith('/**') && !p.rawGlob.replace(/^!/, '').endsWith('/**');
}

function mustBeHierarchical(chain: GitIgnoreFile[]): void {
    let root = '';
    for (const file of chain) {
        if (!file.root.startsWith(root)) {
            throw new Error('Hierarchy violation - files are not nested');
        }
        root = file.root;
    }
}

function globToString(glob: GlobPatternWithRoot, relativeToDir: string | URL): string | undefined {
    if (glob.isGlobalPattern) return glob.glob;

    relativeToDir = toFileDirURL(relativeToDir);

    const root = toFileDirURL(glob.root);

    if (isParentOf(root, relativeToDir) && glob.glob.startsWith('**/')) return glob.glob;

    const base = makeRelativeTo(root, relativeToDir);
    if (base === undefined) return undefined;
    return (base ? base + '/' : '') + glob.glob;
}

export const __testing__: {
    mustBeHierarchical: typeof mustBeHierarchical;
} = {
    mustBeHierarchical,
};
