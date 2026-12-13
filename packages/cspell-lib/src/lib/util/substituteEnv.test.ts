import { canReadEnv, getEnv } from '@streetsidesoftware/env-toolkit';
import { afterEach, describe, expect, test, vi } from 'vitest';

describe('Validate @streetsidesoftware/env-toolkit assumptions', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test('reads the variable without Deno', () => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        expect(canReadEnv('CSPELL_TEST_ENV')).toBe(true);
        expect(getEnv('CSPELL_TEST_ENV')).toBe('value');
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
        state        | canRead  | expected
        ${'granted'} | ${true}  | ${'value'}
        ${'prompt'}  | ${false} | ${undefined}
        ${'denied'}  | ${false} | ${undefined}
    `('Deno permission $state', ({ state, canRead, expected }) => {
        vi.stubEnv('CSPELL_TEST_ENV', 'value');
        const querySync = vi.fn(() => ({ state }));
        vi.stubGlobal('Deno', { permissions: { querySync } });
        expect(canReadEnv('CSPELL_TEST_ENV')).toBe(canRead);
        expect(getEnv('CSPELL_TEST_ENV')).toBe(expected);
        expect(querySync).toHaveBeenCalledWith({ name: 'env', variable: 'CSPELL_TEST_ENV' });
    });
});

// cspell:ignore unstub
