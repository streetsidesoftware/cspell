import type globalDirectoryModule from 'global-directory' with { 'resolution-mode': 'import' };

/**
 * The folders of globally installed npm and yarn packages.
 *
 * `global-directory` reads the whole environment when it loads, so it is loaded only when needed. Under Deno, a run
 * that may not read the whole environment has no global folders.
 */
export function findGlobalPaths(): string[] {
    try {
        // eslint-disable-next-line unicorn/prefer-module, @typescript-eslint/no-require-imports
        const globalDirectory: typeof globalDirectoryModule = require('global-directory').default;
        return [globalDirectory.npm.packages, globalDirectory.yarn.packages];
    } catch {
        return [];
    }
}
