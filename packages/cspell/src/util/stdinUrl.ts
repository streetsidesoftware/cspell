import assert from 'node:assert';

import { toFileURL } from '@cspell/url';

import { STDINProtocol } from './constants.js';

/**
 * Check whether a URL is plain `stdin`, which has no file name to show.
 *
 * Plain `stdin` is `stdin://`, with no path, or has the current directory as its path.
 */
export function isStdinWithoutPath(url: URL): boolean {
    return url.protocol === STDINProtocol && (!url.pathname || url.pathname.endsWith('/'));
}

export function isStdinUrl(url: string | URL): boolean {
    if (url instanceof URL) {
        return url.protocol === STDINProtocol;
    }
    return url.startsWith(STDINProtocol);
}

/**
 * Normalize and resolve a stdin url.
 * @param url - stdin url to resolve.
 * @param cwd - file path to resolve relative paths against.
 * @returns
 */
export function resolveStdinUrl(url: string, cwd: string | URL): URL {
    assert(url.startsWith(STDINProtocol), `Expected url to start with ${STDINProtocol}`);
    const path = decodeURIComponent(url)
        .slice(STDINProtocol.length)
        .replace(/^\/\//, '')
        .replace(/^\/([a-z]:)/i, '$1');
    const fileUrl = toFileURL(path, cwd);
    // If the path is empty,
    return new URL(fileUrl.toString().replace(/^file:/, STDINProtocol) + (path ? '' : '/'));
}
