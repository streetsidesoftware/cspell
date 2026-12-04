import { afterEach, describe, expect, test, vi } from 'vitest';

import { canReadEnv, getEnv } from './env.js';

describe('getEnv', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test('reads the variable without Deno', () => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        expect(getEnv('CSPELL_TEST_ENV')).toBe('value');
        expect(canReadEnv('CSPELL_TEST_ENV')).toBe(true);
    });

    test.each`
        name
        ${'constructor'}
        ${'toString'}
        ${'__proto__'}
    `('a name on Object.prototype is not a variable: $name', ({ name }) => {
        expect(getEnv(name)).toBeUndefined();
    });

    test.each`
        state        | expected
        ${'granted'} | ${'value'}
        ${'prompt'}  | ${undefined}
        ${'denied'}  | ${undefined}
    `('Deno permission $state', ({ state, expected }) => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        const querySync = vi.fn(() => ({ state }));
        vi.stubGlobal('Deno', { permissions: { querySync } });
        expect(getEnv('CSPELL_TEST_ENV')).toBe(expected);
        expect(canReadEnv('CSPELL_TEST_ENV')).toBe(state === 'granted');
        expect(querySync).toHaveBeenCalledWith({ name: 'env', variable: 'CSPELL_TEST_ENV' });
    });
});

// cspell:ignore unstub
