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
 * Resolve a stdin URL against the folder `cwd`, keeping the `stdin:` protocol.
 *
 * - `cwd` is a folder path, or a folder URL that ends in `/`.
 * - An empty path, as in `stdin:` or `stdin://`, resolves to `cwd` itself, ending in `/`.
 */
export function resolveStdinUrl(url: string, cwd: string | URL): URL {
    assert(url.startsWith(STDINProtocol), `Expected url to start with ${STDINProtocol}`);
    const path = decodeURIComponent(url)
        .slice(STDINProtocol.length)
        .replace(/^\/\//, '')
        .replace(/^\/([a-z]:)/i, '$1');
    const fileUrl = path ? toFileURL(path, cwd) : toFileDirURL(cwd);
    return new URL(fileUrl.href.replace(/^file:/, STDINProtocol));
}
