import { afterEach, describe, expect, test, vi } from 'vitest';

import { getEnv } from './env.js';

describe('getEnv', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test('reads the variable without Deno', () => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        expect(getEnv('CSPELL_TEST_ENV')).toBe('value');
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
        expect(querySync).toHaveBeenCalledWith({ name: 'env', variable: 'CSPELL_TEST_ENV' });
    });
});

// cspell:ignore unstub
