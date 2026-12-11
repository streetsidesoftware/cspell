import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { DictionaryDefinition } from '@cspell/cspell-types';
import { describe, expect, test } from 'vitest';

import { getDictionaryDefinitionInfo } from './DictionaryDefinitionInfo.js';

describe('getDictionaryDefinitionInfo', () => {
    test('one entry for each dictionary definition, in order', async () => {
        const file = path.resolve('dicts/words.txt');
        const words: DictionaryDefinition = { name: 'words', description: 'Some words', path: file };
        const inline: DictionaryDefinition = { name: 'inline', words: ['one'] };

        const result = getDictionaryDefinitionInfo({ dictionaryDefinitions: [words, inline] });

        expect(result).toEqual([
            {
                name: 'words',
                description: 'Some words',
                path: file,
                displayPath: pathToFileURL(file),
                definition: words,
            },
            { name: 'inline', description: undefined, path: undefined, displayPath: undefined, definition: inline },
        ]);
    });

    test('a URL is shown without its user name, password, query or fragment', async () => {
        const path = 'https://user:pass@example.com/dict/words.txt?key=abc#part';
        const remote: DictionaryDefinition = { name: 'remote', path };

        const [result] = getDictionaryDefinitionInfo({ dictionaryDefinitions: [remote] });

        expect(result).toEqual(
            expect.objectContaining({ path, displayPath: new URL('https://example.com/dict/words.txt') }),
        );
    });

    test('settings without dictionary definitions', async () => {
        expect(getDictionaryDefinitionInfo({})).toEqual([]);
    });
});
