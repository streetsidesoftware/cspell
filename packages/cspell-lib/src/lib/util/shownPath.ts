import { getFileSystem } from '../fileSystem.js';
import { toFilePathOrHref, toFileUrl } from './url.js';

/**
 * Choose how to show a path from a config file that had an `${env:NAME}` substitution:
 * - the local file it resolves to, without a query or fragment, if that file exists;
 * - otherwise, the raw path.
 * @param resolved - where the path resolves.
 * @param raw - the path from the config file, before substitution.
 * @returns the path or URL to show.
 */
export async function shownPath(resolved: string | URL, raw: string): Promise<string> {
    const url = toFileUrl(resolved);
    if (url.protocol !== 'file:') return raw;
    const file = new URL(url.pathname, url);
    return (await isFile(file)) ? toFilePathOrHref(file) : raw;
}

async function isFile(url: URL): Promise<boolean> {
    try {
        return (await getFileSystem().stat(url)).isFile();
    } catch {
        return false;
    }
}
