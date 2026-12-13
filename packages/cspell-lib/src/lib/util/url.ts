import { cleanUrl, isUrlLike, toFileDirURL, toFilePathOrHref, toFileURL, urlRelative } from '@cspell/url';

import { srcDirectory } from '../pkg-info.mjs';
import { hasEnvPlaceholder } from './placeholders.js';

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
 * - Any other local file: in full.
 * - A URL: without its user name, password, query or fragment.
 */
export function relativeToCwd(file: string | URL): string {
    const url = toFileUrl(file);
    if (url.protocol !== 'file:' || url.host) return cleanUrl(url).href;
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
 * Name a file for a message:
 * - a local file URL: its path;
 * - any other URL: without its user name, password, query or fragment;
 * - anything else: as given.
 */
export function toMessageFileName(file: string | URL): string {
    const url = file instanceof URL ? file : isUrlLike(file) ? URL.parse(file) : undefined;
    if (!url) return file.toString();
    return url.protocol === 'file:' ? toFilePathOrHref(url) : cleanUrl(url).href;
}

/**
 * How to show the location of a dictionary file:
 * - a raw path, which holds `${env:`, as text: it has no URL;
 * - a path as the URL of the local file;
 * - a URL without its user name, password, query or fragment;
 * - an invalid URL as text.
 */
export function toDisplayFileLocation(path: string): URL | string {
    if (hasEnvPlaceholder(path)) return path;
    const url = isUrlLike(path) ? URL.parse(path) : toFileUrl(path);
    return url ? cleanUrl(url) : path;
}

export function fileURLOrPathToPath(filenameOrURL: string | URL): string {
    return toFilePathOrHref(filenameOrURL);
}

const regExpWindowsPathDriveLetter = /^([a-zA-Z]):[\\]/;

export function windowsDriveLetterToUpper(absoluteFilePath: string): string {
    return absoluteFilePath.replace(regExpWindowsPathDriveLetter, (s) => s.toUpperCase());
}
