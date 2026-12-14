import assert from 'node:assert';

import { toFileDirURL, toFileURL } from '@cspell/url';

import { STDINProtocol } from './constants.js';

/**
 * Check whether a URL is a stdin URL without a file name: its path is empty, or ends in `/`.
 */
export function isStdinWithoutFileName(url: URL): boolean {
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
    // An empty path names the folder `cwd`.
    const fileUrl = path ? toFileURL(path, cwd) : toFileDirURL(cwd);
    return new URL(fileUrl.href.replace(/^file:/, STDINProtocol));
}
