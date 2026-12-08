import { getFileSystem } from '../fileSystem.js';
import { toFilePathOrHref, toFileUrl } from './url.js';

/**
 * The path as written in a config file, keyed by the href of where it resolves.
 * Only paths with an `${env:NAME}` substitution are kept.
 */
const writtenPaths = new Map<string, string>();

/**
 * Remember how a path with a substitution was written, for {@link pathToShow}.
 * @param resolved - where the path resolves.
 * @param written - the path as written in the config file.
 */
export function recordSubstitutedPath(resolved: string | URL, written: string): void {
    writtenPaths.set(toFileUrl(resolved).href, written);
}

/**
 * Name a dictionary or config file in output.
 *
 * A path written in a config file with an `${env:NAME}` substitution is named by the local file it resolves to,
 * without a query or fragment, if that file exists. Otherwise it is named as written.
 * @param path - the location of the file.
 * @returns the path or URL to show.
 */
export async function pathToShow(path: string | URL): Promise<string> {
    const url = toFileUrl(path);
    const written = writtenPaths.get(url.href);
    if (written === undefined) return toFilePathOrHref(path);
    if (url.protocol !== 'file:') return written;
    const file = new URL(url.pathname, url);
    return (await isFile(file)) ? toFilePathOrHref(file) : written;
}

async function isFile(url: URL): Promise<boolean> {
    try {
        return (await getFileSystem().stat(url)).isFile();
    } catch {
        return false;
    }
}
