import { afterEach, describe, expect, test, vi } from 'vitest';

import type { ConfigTrustLevel } from '../options.js';
import { ApplicationError } from '../util/errors.js';
import { determineTrustLevel, parseTrustLevel } from './trustLevel.js';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('determineTrustLevel', () => {
    test.each`
        env          | option       | expected
        ${undefined} | ${undefined} | ${'full'}
        ${''}        | ${undefined} | ${'full'}
        ${''}        | ${'low'}     | ${'low'}
        ${undefined} | ${'full'}    | ${'full'}
        ${undefined} | ${'zero'}    | ${'zero'}
        ${'low'}     | ${undefined} | ${'low'}
        ${'none'}    | ${undefined} | ${'zero'}
        ${'0'}       | ${undefined} | ${'zero'}
        ${'low'}     | ${'full'}    | ${'low'}
        ${'low'}     | ${'zero'}    | ${'zero'}
        ${'zero'}    | ${'low'}     | ${'zero'}
        ${'full'}    | ${'low'}     | ${'low'}
    `('CSPELL_TRUST_LEVEL: $env, option: $option', ({ env, option, expected }) => {
        vi.stubEnv('CSPELL_TRUST_LEVEL', env);
        expect(determineTrustLevel(option)).toBe(expected);
    });

    test.each(['high', 'Low', '1', 'toString'])('CSPELL_TRUST_LEVEL: %s is an error', (env) => {
        vi.stubEnv('CSPELL_TRUST_LEVEL', env);
        expect(() => determineTrustLevel('zero')).toThrow(
            new ApplicationError('The environment variable CSPELL_TRUST_LEVEL must be "full", "low", or "zero".'),
        );
    });

    test.each(['high', 'none', '0', ''])('the API does not accept: "%s"', (option) => {
        vi.stubEnv('CSPELL_TRUST_LEVEL', undefined);
        expect(() => determineTrustLevel(option as ConfigTrustLevel)).toThrow(
            new ApplicationError('The trust level must be "full", "low", or "zero".'),
        );
    });
});

describe('parseTrustLevel', () => {
    test.each`
        value     | expected
        ${'full'} | ${'full'}
        ${'low'}  | ${'low'}
        ${'zero'} | ${'zero'}
        ${'none'} | ${'zero'}
        ${'0'}    | ${'zero'}
    `('$value', ({ value, expected }) => {
        expect(parseTrustLevel(value)).toBe(expected);
    });

    test.each(['', 'high', 'LOW'])('"%s" is not a level', (value) => {
        expect(parseTrustLevel(value)).toBeUndefined();
    });
});

// cspell:ignore unstub
