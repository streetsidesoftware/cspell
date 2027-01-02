import type { CSpellConfigFile } from 'cspell-config-lib';
import { CSpellConfigFileJson, CSpellConfigFileYaml } from 'cspell-config-lib';
import { describe, expect, test } from 'vitest';

import { ApplicationError } from '../util/errors.js';
import { addDictionariesToConfigFile, addImportsToConfigFile } from './adjustConfig.js';

const importUrl = 'https://example.com/cspell.json';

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
        ${'cspell.yaml'} | ${'dictionaries: { a: 1 }'}
        ${'cspell.json'} | ${'{ "dictionaries": "node" }'}
    `('reports dictionaries that are not a list: $content', ({ name, content }) => {
        const fn = () => addDictionariesToConfigFile(parseConfig(name, content), ['css']);
        expect(fn).toThrow(new ApplicationError('The `dictionaries` setting must be a list of strings.'));
    });

    test.each`
        name             | content                         | expected
        ${'cspell.yaml'} | ${'import: ./a.json'}           | ${['./a.json', importUrl]}
        ${'cspell.yaml'} | ${'import: [./a.json]'}         | ${['./a.json', importUrl]}
        ${'cspell.json'} | ${'{ "import": "./a.json" }'}   | ${['./a.json', importUrl]}
        ${'cspell.json'} | ${'{ "import": ["./a.json"] }'} | ${['./a.json', importUrl]}
        ${'cspell.json'} | ${'{}'}                         | ${[importUrl]}
    `('adds an import to $content', async ({ name, content, expected }) => {
        const file = parseConfig(name, content);
        await addImportsToConfigFile(file, [importUrl], undefined);
        expect(file.settings.import).toEqual(expected);
    });

    test.each`
        name             | content
        ${'cspell.yaml'} | ${'import: { a: 1 }'}
        ${'cspell.yaml'} | ${'import: 5'}
        ${'cspell.json'} | ${'{ "import": { "a": 1 } }'}
        ${'cspell.json'} | ${'{ "import": 5 }'}
    `('reports an import that is not a string or a list: $content', async ({ name, content }) => {
        const file = parseConfig(name, content);
        await expect(addImportsToConfigFile(file, [importUrl], undefined)).rejects.toThrow(
            new ApplicationError('The `import` setting must be a string or a list of strings.'),
        );
        expect(file.settings).toEqual(parseConfig(name, content).settings);
    });

    test.each`
        name             | content
        ${'cspell.yaml'} | ${'import:\ndictionaries:\n'}
        ${'cspell.json'} | ${'{ "import": null, "dictionaries": null }'}
    `('adds to empty settings in $name', async ({ name, content }) => {
        const file = parseConfig(name, content);
        await addImportsToConfigFile(file, [importUrl], undefined);
        addDictionariesToConfigFile(file, ['css']);
        expect(file.settings).toEqual({ import: [importUrl], dictionaries: ['css'] });
    });
});

function parseConfig(name: string, content: string): CSpellConfigFile {
    const file = { url: new URL(name, import.meta.url), content };
    return name.endsWith('.json') ? CSpellConfigFileJson.parse(file) : CSpellConfigFileYaml.parse(file);
}
