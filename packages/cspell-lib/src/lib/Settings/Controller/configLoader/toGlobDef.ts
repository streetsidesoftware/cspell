import type { Glob, GlobDef } from '@cspell/cspell-types';

import { toFilePathOrHref } from '../../../util/url.js';

export const rootPlaceHolder = '${root}';

/**
 * @param root - the root folder. It replaces `${root}` at the start of a glob. When it is `undefined`, `${root}` is
 *   resolved when the glob is matched.
 */
export function toGlobDef(
    g: undefined,
    globRoot: string | undefined,
    source: string | undefined,
    root: URL | undefined,
): undefined;
export function toGlobDef(
    g: Glob,
    globRoot: string | undefined,
    source: string | undefined,
    root: URL | undefined,
): GlobDef;
export function toGlobDef(
    g: Glob[],
    globRoot: string | undefined,
    source: string | undefined,
    root: URL | undefined,
): GlobDef[];
export function toGlobDef(
    g: Glob | Glob[],
    globRoot: string | undefined,
    source: string | undefined,
    root: URL | undefined,
): GlobDef | GlobDef[];
export function toGlobDef(
    g: Glob | Glob[] | undefined,
    globRoot: string | undefined,
    source: string | undefined,
    root: URL | undefined,
): GlobDef | GlobDef[] | undefined {
    if (g === undefined) return undefined;
    if (Array.isArray(g)) {
        return g.map((g) => toGlobDef(g, globRoot, source, root));
    }
    if (typeof g === 'string') {
        const glob: GlobDef = { glob: g };
        if (globRoot !== undefined) {
            glob.root = globRoot;
        }
        return toGlobDef(glob, globRoot, source, root);
    }
    const def =
        root !== undefined && g.glob.startsWith(rootPlaceHolder)
            ? { ...g, glob: g.glob.slice(rootPlaceHolder.length), root: toFilePathOrHref(root) }
            : g;
    if (source) {
        return { ...def, source };
    }
    return def;
}
