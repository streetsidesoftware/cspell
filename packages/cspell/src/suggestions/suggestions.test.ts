import { afterEach, describe, expect, test, vi } from 'vitest';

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
});
