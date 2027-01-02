import type { CSpellConfigFile } from 'cspell-config-lib';
import { CSpellConfigFileJson, CSpellConfigFileYaml } from 'cspell-config-lib';
import { describe, expect, test } from 'vitest';

import { ApplicationError } from '../util/errors.js';
import { addDictionariesToConfigFile, addImportsToConfigFile } from './adjustConfig.js';

describe('adjustConfig', () => {
    test.each`
        name             | content
        ${'cspell.yaml'} | ${'dictionaries: [node]'}
        ${'cspell.json'} | ${'{ "dictionaries": ["node"] }'}
    `('adds a dictionary to the list in $name', ({ name, content }) => {
        const file = parseConfig(name, content);
        addDictionariesToConfigFile(file, ['css', 'node']);
        expect(file.settings.dictionaries).toEqual(['node', 'css']);
    });

    test.each`
        name             | content
        ${'cspell.yaml'} | ${'dictionaries: node'}
        ${'cspell.json'} | ${'{ "dictionaries": "node" }'}
    `('reports dictionaries that are not a list in $name', ({ name, content }) => {
        const fn = () => addDictionariesToConfigFile(parseConfig(name, content), ['css']);
        expect(fn).toThrow(new ApplicationError('The `dictionaries` setting must be a list of strings.'));
    });

    test('reports an import that is not a string or a list', async () => {
        const file = parseConfig('cspell.yaml', 'import: { a: 1 }');
        await expect(addImportsToConfigFile(file, [], undefined)).rejects.toThrow(
            new ApplicationError('The `import` setting must be a string or a list of strings.'),
        );
    });
});

function parseConfig(name: string, content: string): CSpellConfigFile {
    const file = { url: new URL(name, import.meta.url), content };
    return name.endsWith('.json') ? CSpellConfigFileJson.parse(file) : CSpellConfigFileYaml.parse(file);
}
