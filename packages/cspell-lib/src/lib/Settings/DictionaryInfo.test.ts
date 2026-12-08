import type { DictionaryDefinition } from '@cspell/cspell-types';
import { describe, expect, test } from 'vitest';

import { getDictionaryInfo } from './DictionaryInfo.js';

describe('getDictionaryInfo', () => {
    test('one entry for each dictionary definition, in order', async () => {
        const words: DictionaryDefinition = { name: 'words', description: 'Some words', path: '/dicts/words.txt' };
        const inline: DictionaryDefinition = { name: 'inline', words: ['one'] };

        const result = await getDictionaryInfo({ dictionaryDefinitions: [words, inline] });

        expect(result).toEqual([
            { name: 'words', description: 'Some words', path: '/dicts/words.txt', definition: words },
            { name: 'inline', description: undefined, path: undefined, definition: inline },
        ]);
    });

    test('settings without dictionary definitions', async () => {
        expect(await getDictionaryInfo({})).toEqual([]);
    });
});
