import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { addTrailingSlash, windowsDriveLetterToUpper } from '../../../util/url.js';

/**
 * A config file in one of these folders takes the folder above as its glob root.
 */
const nestedConfigDirectories: Record<string, true> = {
    '.vscode': true,
    '.config': true, // this should be removed in the future, but it is a breaking change.
};

/**
 * Return the glob root, relative to the config file's folder, that a config file with no `globRoot` uses when the
 * legacy glob root doesn't apply.
 * @param urlSettingsFile - The config file.
 * @returns `..` for a config file in a `.vscode` or `.config` folder, otherwise `.`.
 */
export function calculateRelativeGlobRoot(urlSettingsFile: URL): '.' | '..' {
    const dir = new URL('.', urlSettingsFile);
    return path.posix.basename(dir.pathname) in nestedConfigDirectories ? '..' : '.';
}

/**
 * Format a folder as settings hold a glob root: a path for a local folder, otherwise a URL ending in `/`.
 * @param urlFolder - The folder.
 */
export function formatGlobRoot(urlFolder: URL): string {
    return urlFolder.protocol === 'file:'
        ? windowsDriveLetterToUpper(path.resolve(fileURLToPath(urlFolder)))
        : addTrailingSlash(urlFolder).href;
}
