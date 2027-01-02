import { toFileDirURL, toFileURL } from '@cspell/url';

import { STDINProtocol } from '../util/constants.js';
import { applicationAssert } from '../util/errors.js';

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
    applicationAssert(url.startsWith(STDINProtocol), `Expected url to start with ${STDINProtocol}`);
    const path = decodeURIComponent(url)
        .slice(STDINProtocol.length)
        .replace(/^\/\//, '')
        .replace(/^\/([a-z]:)/i, '$1');
    const fileUrl = path ? toFileURL(path, cwd) : toFileDirURL(cwd);
    return new URL(fileUrl.href.replace(/^file:/, STDINProtocol));
}
