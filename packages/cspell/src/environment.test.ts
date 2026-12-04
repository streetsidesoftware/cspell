import { afterEach, describe, expect, test, vi } from 'vitest';

import { getEnv, getEnvironmentVariable } from './environment.js';

describe('environment', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test('getEnvironmentVariable', () => {
        vi.stubEnv('CSPELL_ROOT', 'root');
        expect(getEnvironmentVariable('CSPELL_ROOT')).toBe('root');
    });

    test('getEnv without Deno', () => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        expect(getEnv('CSPELL_TEST_ENV')).toBe('value');
    });

    test.each`
        state        | expected
        ${'granted'} | ${'value'}
        ${'prompt'}  | ${undefined}
        ${'denied'}  | ${undefined}
    `('getEnv with Deno permission $state', ({ state, expected }) => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        const querySync = vi.fn(() => ({ state }));
        vi.stubGlobal('Deno', { permissions: { querySync } });
        expect(getEnv('CSPELL_TEST_ENV')).toBe(expected);
        expect(querySync).toHaveBeenCalledWith({ name: 'env', variable: 'CSPELL_TEST_ENV' });
    });
});

// cspell:ignore unstub
