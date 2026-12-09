import { cleanUrl, isUrlLike, toFileDirURL, toFilePathOrHref, toFileURL, urlRelative } from '@cspell/url';

import { srcDirectory } from '../pkg-info.mjs';

export {
    addTrailingSlash,
    cleanUrl,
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

/**
 * Name a file for a message.
 * - A local file under the current working directory, or under a folder at most three levels above it: relative to it.
 * - Any other file or URL: in full.
 */
export function relativeToCwd(file: string | URL): string {
    const url = toFileUrl(file);
    if (url.protocol !== 'file:' || url.host) return url.href;
    let relPath: string;
    try {
        relPath = urlRelative(cwdURL(), url);
    } catch {
        // The path has an invalid escape.
        return url.href;
    }
    if (relPath.startsWith('/') || relPath.startsWith('../../../../')) return toFilePathOrHref(url);
    return relPath.startsWith('../') ? relPath : `./${relPath}`;
}

/**
 * How a location is shown:
 * - a raw path, which holds `${env:`, as it is: no URL that is loaded or resolved holds it;
 * - a local file by its path;
 * - any other URL without its user name, password, query or fragment;
 * - anything else as it is.
 */
export function toDisplayLocation(location: string): string {
    if (location.includes('${env:') || !isUrlLike(location)) return location;
    const url = URL.parse(location);
    return url ? toFilePathOrHref(cleanUrl(url)) : location;
}

export function fileURLOrPathToPath(filenameOrURL: string | URL): string {
    return toFilePathOrHref(filenameOrURL);
}

const regExpWindowsPathDriveLetter = /^([a-zA-Z]):[\\]/;

export function windowsDriveLetterToUpper(absoluteFilePath: string): string {
    return absoluteFilePath.replace(regExpWindowsPathDriveLetter, (s) => s.toUpperCase());
}
