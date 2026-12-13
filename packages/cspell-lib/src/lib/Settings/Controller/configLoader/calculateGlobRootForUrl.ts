import path from 'node:path';

/**
 * A config file in one of these folders takes the folder above as its glob root.
 */
const nestedConfigDirectories: Record<string, true> = {
    '.vscode': true,
    '.config': true, // this should be removed in the future, but it is a breaking change.
};

/**
 * The glob root, relative to the config file's folder, of a config file whose globs are relative to its own location.
 * @param urlSettingsFile - The config file.
 * @returns `..` for a config file in a `.vscode` or `.config` folder, otherwise `.`.
 */
export function calculateGlobRootForUrl(urlSettingsFile: URL): '.' | '..' {
    const dir = new URL('.', urlSettingsFile);
    return path.posix.basename(dir.pathname) in nestedConfigDirectories ? '..' : '.';
}
