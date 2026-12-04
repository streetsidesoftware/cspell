import { afterEach, describe, expect, test, vi } from 'vitest';

import { getOutputWidth } from './outputWidth.js';

describe('getOutputWidth', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test.each`
        columns      | streamColumns | expected
        ${undefined} | ${undefined}  | ${undefined}
        ${undefined} | ${100}        | ${100}
        ${'72'}      | ${100}        | ${72}
        ${' 72 '}    | ${undefined}  | ${72}
        ${''}        | ${100}        | ${100}
        ${'0'}       | ${100}        | ${100}
        ${'-5'}      | ${100}        | ${100}
        ${'7.5'}     | ${100}        | ${100}
        ${'wide'}    | ${100}        | ${100}
    `('COLUMNS=$columns stream.columns=$streamColumns', ({ columns, streamColumns, expected }) => {
        vi.stubEnv('COLUMNS', columns);
        expect(getOutputWidth({ columns: streamColumns })).toBe(expected);
    });
});

// cspell:ignore unstub
