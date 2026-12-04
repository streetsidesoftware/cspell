interface DenoRuntime {
    permissions: {
        querySync(descriptor: { name: 'env'; variable: string }): { state: string };
    };
}

type GlobalWithDeno = typeof globalThis & { Deno?: DenoRuntime };

/**
 * Get the value of an environment variable.
 *
 * Under Deno, a variable the run is not allowed to read is `undefined`.
 */
export function getEnv(name: string): string | undefined {
    return canReadEnv(name) ? process.env[name] : undefined;
}

/**
 * Whether the run may read an environment variable. Only Deno can refuse.
 *
 * Asking Deno first keeps a read from prompting the user or throwing.
 */
export function canReadEnv(name: string): boolean {
    const deno = (globalThis as GlobalWithDeno).Deno;
    return !deno || deno.permissions.querySync({ name: 'env', variable: name }).state === 'granted';
}
