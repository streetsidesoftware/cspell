import { toFileDirURL, toFilePathOrHref, toFileURL } from '@cspell/url';

import { srcDirectory } from '../pkg-info.mjs';

export {
    addTrailingSlash,
    isDataURL,
    isFileURL,
    isUrlLike as isURLLike,
    toFileURL as resolveFileWithURL,
    toFileDirURL,
    toFilePathOrHref,
    toURL,
} from '@cspell/url';

/**
 * This is a URL that can be used for searching for modules.
 * @returns URL for the source directory
 */
export function getSourceDirectoryUrl(): URL {
    const srcDirectoryURL = toFileDirURL(srcDirectory);
    return srcDirectoryURL;
}

/**
 * @param path - path to convert to a URL
 * @param relativeTo - URL to resolve the path against or the current working directory.
 * @returns a URL
 */
export function relativeTo(path: string, relativeTo?: URL | string): URL {
    return toFileURL(path, relativeTo ?? cwdURL());
}

export function cwdURL(): URL {
    return toFileDirURL('./');
}

export function toFileUrl(file: string | URL): URL {
    return toFileURL(file, cwdURL());
}

export function relativeToCwd(file: string | URL): string {
    const url = toFileUrl(file);
    if (url.protocol !== 'file:') return toFilePathOrHref(file);
    const cwdPath = cwdURL().pathname.split('/').slice(0, -1);
    const urlPath = url.pathname.split('/');
    if (urlPath[0] !== cwdPath[0]) return toFilePathOrHref(file);
    let i = 0;
    for (; i < cwdPath.length; ++i) {
        if (cwdPath[i] !== urlPath[i]) break;
    }
    const segments = cwdPath.length - i;
    if (segments > 3) return toFilePathOrHref(file);
    const prefix = [...'.'.repeat(segments)].map(() => '..').join('/');
    return [prefix || '.', ...urlPath.slice(i)].map(decodeSegment).join('/');
}

/** A file URL can hold a `%` that does not start an escape. Such a segment is shown as written. */
function decodeSegment(segment: string): string {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

export function fileURLOrPathToPath(filenameOrURL: string | URL): string {
    return toFilePathOrHref(filenameOrURL);
}

const regExpWindowsPathDriveLetter = /^([a-zA-Z]):[\\]/;

export function windowsDriveLetterToUpper(absoluteFilePath: string): string {
    return absoluteFilePath.replace(regExpWindowsPathDriveLetter, (s) => s.toUpperCase());
}
