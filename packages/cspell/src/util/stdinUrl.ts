import assert from 'node:assert';

import { toFileURL } from '@cspell/url';

import { STDINProtocol } from './constants.js';

/**
 * Plain `stdin` is given the current directory as its location, so it has no file name to show.
 */
export function isStdinWithoutPath(url: URL): boolean {
    return url.protocol === STDINProtocol && url.pathname.endsWith('/');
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
