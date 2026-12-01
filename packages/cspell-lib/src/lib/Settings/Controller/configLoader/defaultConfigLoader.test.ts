import { describe, expect, test } from 'vitest';

import { getDefaultConfigLoader, resolveConfigFileImports, resolveConfigFiles } from './defaultConfigLoader.js';

describe('defaultConfigLoader', () => {
    test('getDefaultConfigLoader', () => {
        expect(getDefaultConfigLoader()).toEqual(expect.any(Object));
    });

    test('resolveConfigFileImports', async () => {
        const configFile = {
            url: new URL('cspell.json', import.meta.url),
            settings: {
                words: ['one'],
            },
        };
        expect(await resolveConfigFileImports(configFile)).toEqual(expect.objectContaining({ words: ['one'] }));
    });

    test('resolveConfigFiles', async () => {
        const one = { url: new URL('one/cspell.json', import.meta.url), settings: { words: ['one'] } };
        const two = { url: new URL('two/cspell.json', import.meta.url), settings: { words: ['two'] } };
        expect(await resolveConfigFiles([one, two])).toEqual(expect.objectContaining({ words: ['one', 'two'] }));
    });
});
