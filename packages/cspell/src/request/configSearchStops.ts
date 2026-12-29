import { isUrlLike, toFileDirURL, toFilePathOrHref } from '@cspell/url';
import type { StopAtLocation } from 'cspell-lib';

import type { FolderLookup } from '../files/index.js';
import { applicationAssert } from '../util/errors.js';

/**
 * Resolve the `--stop-config-search-at` folders against the current directory, spelled as on disk.
 */
export async function resolveStopFolders(
    folders: readonly string[] | undefined,
    lookup: FolderLookup,
): Promise<URL[] | undefined> {
    if (!folders?.length) return undefined;
    const stops: URL[] = [];
    // One at a time, so each lookup can use the folders found before it.
    for (const folder of folders) {
        stops.push(await resolveStopFolder(folder, lookup));
    }
    return stops;
}

async function resolveStopFolder(folder: string, lookup: FolderLookup): Promise<URL> {
    const filePath = toFilePathOrHref(toFileDirURL(folder));
    const found = isUrlLike(filePath) ? undefined : await lookup.find(filePath);
    applicationAssert(found, 'Each --stop-config-search-at path must be an existing folder.');
    return toFileDirURL(found);
}

/**
 * Work out where the search for each file's config stops.
 *
 * Unless the config loaded at startup was found by searching, the search stops at the root without looking in it. A
 * stop folder at or above the root takes its place.
 *
 * When the search at startup found no config, the stop at the root changes nothing: that search already looked in the
 * root and above it.
 *
 * @param stopFolders - the resolved `--stop-config-search-at` folders.
 * @param configFoundBySearch - the config loaded at startup was found by searching.
 */
export function calcFileConfigSearchStops(
    stopFolders: readonly URL[] | undefined,
    root: URL,
    configFoundBySearch: boolean,
): (URL | StopAtLocation)[] | undefined {
    const stops: (URL | StopAtLocation)[] = stopFolders ? [...stopFolders] : [];
    if (!configFoundBySearch && !stopFolders?.some((folder) => root.href.startsWith(folder.href))) {
        stops.push({ url: root, exclusive: true });
    }
    return stops.length ? stops : undefined;
}
