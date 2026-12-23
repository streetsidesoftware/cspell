import fs from 'node:fs/promises';
import * as path from 'node:path';

import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import { asyncIterableToArray } from '../util/async.js';
import { getTimeMeasurer } from '../util/timer.js';
import { suggestions } from './suggestions.js';

vi.mock('../util/timer.js', () => ({ getTimeMeasurer: vi.fn() }));

describe('suggestions', () => {
    afterEach(() => {
        vi.resetAllMocks();
    });

    test('each word given as an argument is timed on its own', { timeout: 10_000 }, async () => {
        // Each timer reports its own number, so a result shows which timer measured it.
        let timers = 0;
        vi.mocked(getTimeMeasurer).mockImplementation(() => {
            const id = ++timers;
            return () => id;
        });

        const results = await asyncIterableToArray(suggestions(['hello', 'world', 'again'], {}));

        expect(results.map(({ word, elapsedTimeMs }) => [word, elapsedTimeMs])).toEqual([
            ['hello', 1],
            ['world', 2],
            ['again', 3],
        ]);
    });

    test.each`
        defaultConfiguration | expected
        ${undefined}         | ${true}
        ${false}             | ${false}
    `(
        'uses the default dictionaries, defaultConfiguration: $defaultConfiguration',
        { timeout: 10_000 },
        async ({ defaultConfiguration, expected }) => {
            const config = path.join(await createTempFolder(import.meta.url), 'cspell.json');
            await fs.writeFile(config, '{}');

            const [result] = await asyncIterableToArray(suggestions(['helo'], { config, defaultConfiguration }));

            expect(result.suggestions.some(({ word }) => word === 'hello')).toBe(expected);
        },
    );
});

// cspell:ignore helo
