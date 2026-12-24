import { basenameOfUrlPathname } from '@cspell/url';

export {
    basenameOfUrlPathname,
    isFileURL,
    isURL,
    isUrlLike,
    toFileURL,
    toURL,
    urlBasename,
    urlParent as urlDirname,
} from '@cspell/url';

/**
 * return the basename of a path, removing the trailing `/` if present.
 * @param path
 * @returns
 */
export function basename(path: string): string {
    const base = basenameOfUrlPathname(path);
    return base.endsWith('/') && !base.endsWith(':/') ? base.slice(0, -1) : base;
}
