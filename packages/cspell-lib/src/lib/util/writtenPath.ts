import { getFileSystem } from '../fileSystem.js';
import { toFilePathOrHref, toFileUrl } from './url.js';

/**
 * Name a path that was written in a config file with an `${env:NAME}` substitution.
 *
 * It is named by the local file it resolves to, without a query or fragment, if that file exists. Otherwise it is
 * named as written.
 * @param resolved - where the path resolves.
 * @param written - the path as written in the config file.
 * @returns the path or URL to show.
 */
export async function writtenPathToShow(resolved: string | URL, written: string): Promise<string> {
    const url = toFileUrl(resolved);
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
