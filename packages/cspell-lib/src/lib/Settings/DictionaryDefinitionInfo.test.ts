import type { DictionaryDefinition } from '@cspell/cspell-types';
import { describe, expect, test } from 'vitest';

import { getDictionaryDefinitionInfo } from './DictionaryDefinitionInfo.js';

describe('getDictionaryDefinitionInfo', () => {
    test('one entry for each dictionary definition, in order', async () => {
        const words: DictionaryDefinition = { name: 'words', description: 'Some words', path: '/dicts/words.txt' };
        const inline: DictionaryDefinition = { name: 'inline', words: ['one'] };

        const result = getDictionaryDefinitionInfo({ dictionaryDefinitions: [words, inline] });

        expect(result).toEqual([
            {
                name: 'words',
                description: 'Some words',
                path: '/dicts/words.txt',
                displayPath: '/dicts/words.txt',
                definition: words,
            },
            { name: 'inline', description: undefined, path: undefined, displayPath: undefined, definition: inline },
        ]);
    });

    test('a URL is shown without its user name, password, query or fragment', async () => {
        const path = 'https://user:pass@example.com/dict/words.txt?key=abc#part';
        const remote: DictionaryDefinition = { name: 'remote', path };

        const [result] = getDictionaryDefinitionInfo({ dictionaryDefinitions: [remote] });

        expect(result).toEqual(expect.objectContaining({ path, displayPath: 'https://example.com/dict/words.txt' }));
    });

    test('settings without dictionary definitions', async () => {
        expect(getDictionaryDefinitionInfo({})).toEqual([]);
    });
});
