import type globalDirectoryModule from 'global-directory' with { 'resolution-mode': 'import' };

interface DenoRuntime {
    permissions: {
        querySync(descriptor: { name: 'env' }): { state: string };
    };
}

type GlobalWithDeno = typeof globalThis & { Deno?: DenoRuntime };

/**
 * The folders of globally installed npm and yarn packages.
 *
 * `global-directory` reads the whole environment when it loads, so it is loaded only when needed. Under Deno, a run
 * that may not read the whole environment has no global folders.
 */
export function findGlobalPaths(): string[] {
    if (!canReadWholeEnv()) return [];
    try {
        // eslint-disable-next-line unicorn/prefer-module, @typescript-eslint/no-require-imports
        const globalDirectory: typeof globalDirectoryModule = require('global-directory').default;
        return [globalDirectory.npm.packages, globalDirectory.yarn.packages];
    } catch {
        return [];
    }
}

/**
 * Asking Deno first keeps loading `global-directory` from prompting the user.
 */
function canReadWholeEnv(): boolean {
    const deno = (globalThis as GlobalWithDeno).Deno;
    return !deno || deno.permissions.querySync({ name: 'env' }).state === 'granted';
}
