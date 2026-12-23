import fs from 'node:fs/promises';
import * as path from 'node:path';

import { afterEach, describe, expect, test, vi } from 'vitest';

import type { SuggestionOptions } from '../options.js';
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
        settings                               | defaultConfiguration | expected
        ${{}}                                  | ${undefined}         | ${true}
        ${{}}                                  | ${false}             | ${false}
        ${{ loadDefaultConfiguration: false }} | ${undefined}         | ${false}
        ${{ loadDefaultConfiguration: false }} | ${true}              | ${true}
    `(
        'uses the default dictionaries, config: $settings, defaultConfiguration: $defaultConfiguration',
        { timeout: 10_000 },
        async ({ settings, defaultConfiguration, expected }) => {
            const config = path.join(await createTempFolder(import.meta.url), 'cspell.json');
            await fs.writeFile(config, JSON.stringify(settings));

            const words = await suggestWords({ config, defaultConfiguration });

            expect(words.includes('hello')).toBe(expected);
        },
    );

    test('an empty language ID counts as not set', { timeout: 10_000 }, async () => {
        const config = path.join(await createTempFolder(import.meta.url), 'cspell.json');
        await fs.writeFile(config, JSON.stringify({ language: 'en,fr', languageId: 'php' }));
        const options = { config, numSuggestions: 4 };

        const fromConfig = await suggestWords(options);
        expect(await suggestWords({ ...options, languageId: '' })).toEqual(fromConfig);
        expect(await suggestWords({ ...options, languageId: 'plaintext' })).not.toEqual(fromConfig);
    });
});

async function suggestWords(options: SuggestionOptions): Promise<string[]> {
    const [result] = await asyncIterableToArray(suggestions(['helo'], options));
    return result.suggestions.map(({ word }) => word);
}

// cspell:ignore helo
