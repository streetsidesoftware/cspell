interface DenoRuntime {
    permissions: {
        querySync(descriptor: { name: 'env'; variable: string }): { state: string };
    };
}

type GlobalWithDeno = typeof globalThis & { Deno?: DenoRuntime };

/**
 * Get the value of an environment variable.
 *
 * Under Deno, a variable the run is not allowed to read is `undefined`. Asking Deno first keeps the read from
 * prompting the user or throwing.
 */
export function getEnv(name: string): string | undefined {
    const deno = (globalThis as GlobalWithDeno).Deno;
    if (deno && deno.permissions.querySync({ name: 'env', variable: name }).state !== 'granted') return undefined;
    return process.env[name];
}
