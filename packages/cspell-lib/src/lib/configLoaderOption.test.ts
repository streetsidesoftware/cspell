import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { pathPackageFixturesURL } from '../test-util/test.locations.js';
import { createTextDocument } from './Models/TextDocument.js';
import type { IConfigLoader } from './Settings/index.js';
import { createConfigLoader, getDefaultConfigLoader, getDefaultSettings } from './Settings/index.js';
import { spellCheckDocument } from './spellCheckFile.js';
import { suggestionsForWord, suggestionsForWords } from './suggestions.js';
import { checkTextDocument, DocumentValidator, shouldCheckDocument } from './textValidation/index.js';
import { asyncIterableToArray } from './util/util.js';

const loaderMethods = [
    'getDefaultSettings',
    'getGlobalSettingsAsync',
    'mergeConfigFileWithImports',
    'readConfigFile',
    'readSettingsAsync',
    'resolveSettingsImports',
    'searchForConfig',
] as const satisfies (keyof IConfigLoader)[];

const uri = new URL('virtual/sample.txt', pathPackageFixturesURL).href;
const configUrl = new URL('virtual/cspell.json', pathPackageFixturesURL);

// Made up words, each known only to one source.
const fromGlobal = 'globalzword';
const fromSearch = 'searchzword';
const fromConfigFile = 'filezword';
const fromSettings = 'settingszword';

const text = [fromGlobal, fromSearch, fromConfigFile, fromSettings].join(' ');
const doc = { uri, text, languageId: 'plaintext' };
const configFile = { url: configUrl, settings: { words: [fromSettings] } };

describe('configLoader option', () => {
    // Every loader shares the bundled default settings. Load them before the tests mock the loaders.
    beforeAll(() => getDefaultSettings());

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test.each`
        options                          | settings                     | known
        ${{}}                            | ${{ words: [fromSettings] }} | ${[fromGlobal, fromSearch, fromSettings]}
        ${{}}                            | ${configFile}                | ${[fromGlobal, fromSearch, fromSettings]}
        ${{ configFile: 'cspell.json' }} | ${{ words: [fromSettings] }} | ${[fromGlobal, fromConfigFile, fromSettings]}
        ${{ noConfigSearch: true }}      | ${{ import: ['./a.json'] }}  | ${[fromGlobal, fromSettings]}
    `('spellCheckDocument $options $settings', async ({ options, settings, known }) => {
        const configLoader = createTestLoader();
        const defaultCalls = spyOnDefaultLoader();

        const result = await spellCheckDocument(doc, { ...options, configLoader }, settings);

        expect(result.errors).toBeUndefined();
        expect(result.issues.map((issue) => issue.text)).toEqual(text.split(' ').filter((w) => !known.includes(w)));
        expect(defaultCalls()).toEqual([]);
    });

    test('updating the text of a document', async () => {
        const configLoader = createTestLoader();
        const defaultCalls = spyOnDefaultLoader();
        const document = createTextDocument({ uri, content: 'one', languageId: 'plaintext' });
        const validator = new DocumentValidator(document, { configLoader, noConfigSearch: true }, {});
        await validator.prepare();
        expect(configLoader.getDefaultSettings).toHaveBeenCalledTimes(1);
        expect(configLoader.getGlobalSettingsAsync).toHaveBeenCalledTimes(1);

        await validator.updateDocumentText(fromGlobal);

        expect(configLoader.getGlobalSettingsAsync).toHaveBeenCalledTimes(2);
        expect(validator.checkDocument()).toEqual([]);
        expect(defaultCalls()).toEqual([]);
    });

    test('checkTextDocument', async () => {
        const configLoader = createTestLoader();
        const defaultCalls = spyOnDefaultLoader();

        const result = await checkTextDocument(doc, { configLoader });

        const unknown = result.items.filter((item) => item.isError).map((item) => item.text);
        expect(unknown).toEqual([fromConfigFile, fromSettings]);
        expect(defaultCalls()).toEqual([]);
    });

    test.each`
        options                          | words
        ${{}}                            | ${[fromGlobal, fromSearch]}
        ${{ configFile: 'cspell.json' }} | ${[fromGlobal, fromConfigFile]}
    `('shouldCheckDocument $options', async ({ options, words }) => {
        const configLoader = createTestLoader();
        const defaultCalls = spyOnDefaultLoader();

        const result = await shouldCheckDocument({ uri }, { ...options, configLoader }, {});

        expect(result.errors).toEqual([]);
        expect(result.settings.words).toEqual(expect.arrayContaining(words));
        expect(defaultCalls()).toEqual([]);
    });

    // Suggestions load every dictionary that is defined, which is slow with the bundled ones.
    const ownSettings = { words: [fromSettings], loadDefaultConfiguration: false };

    test.each`
        settings
        ${ownSettings}
        ${{ url: configUrl, settings: ownSettings }}
    `('suggestions $settings', async ({ settings }) => {
        const configLoader = createTestLoader();
        const defaultCalls = spyOnDefaultLoader();
        const options = { configLoader };

        const one = await suggestionsForWord('globalzwor', options, settings);
        const [first] = await asyncIterableToArray(suggestionsForWords(['settingszwor'], options, settings));

        expect(one.suggestions.map((s) => s.word)).toContain(fromGlobal);
        expect(first.suggestions.map((s) => s.word)).toContain(fromSettings);
        expect(defaultCalls()).toEqual([]);
    });

    test('the default loader is used when the option is not set', async () => {
        const defaultCalls = spyOnDefaultLoader();
        await spellCheckDocument(doc, {}, {});
        expect(defaultCalls()).toEqual(
            expect.arrayContaining(['getDefaultSettings', 'getGlobalSettingsAsync', 'searchForConfig']),
        );
    });
});

function createTestLoader(): IConfigLoader {
    const loader = createConfigLoader();
    vi.spyOn(loader, 'getDefaultSettings');
    vi.spyOn(loader, 'getGlobalSettingsAsync').mockResolvedValue({ words: [fromGlobal] } as never);
    vi.spyOn(loader, 'searchForConfig').mockResolvedValue({ words: [fromSearch] } as never);
    vi.spyOn(loader, 'readSettingsAsync').mockResolvedValue({ words: [fromConfigFile] } as never);
    vi.spyOn(loader, 'resolveSettingsImports').mockResolvedValue({ words: [fromSettings] } as never);
    return loader;
}

function spyOnDefaultLoader(): () => string[] {
    const loader = getDefaultConfigLoader();
    const spies = loaderMethods.map((name) => ({ name, spy: vi.spyOn(loader, name) }));
    return () => spies.filter(({ spy }) => spy.mock.calls.length).map(({ name }) => name);
}

// cspell:ignore globalzword searchzword filezword settingszword globalzwor settingszwor
