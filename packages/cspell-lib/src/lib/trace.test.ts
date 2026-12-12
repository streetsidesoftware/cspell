import fs from 'node:fs/promises';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { CSpellSettings } from '@cspell/cspell-types';
import { createRedirectProvider } from 'cspell-io';
import type { TestOptions } from 'vitest';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../test-util/index.mjs';
import { getVirtualFS } from './fileSystem.js';
import { getDefaultSettings, mergeSettings } from './Settings/index.js';
import { traceWords } from './trace.js';

const timeout = 20_000;

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const ac = (...params: Parameters<typeof expect.arrayContaining>) => expect.arrayContaining(...params);

const testOptions: TestOptions = { timeout };

describe('Verify trace', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('tests tracing a word', testOptions, async () => {
        const words = ['apple'];
        const config = await getSettings({ ignoreWords: ['apple'], flagWords: ['apple'] });
        const results = await traceWords(words, config, {});
        expect(results.map(({ dictName, found }) => ({ dictName, found }))).toEqual(
            expect.arrayContaining([
                { dictName: 'en-gb', found: true },
                { dictName: 'en_us', found: true },
                { dictName: 'cpp', found: true },
                { dictName: 'typescript', found: false },
                { dictName: 'companies', found: true },
                { dictName: 'softwareTerms', found: false },
                { dictName: '[ignoreWords]', found: true },
                { dictName: '[words]', found: false },
                { dictName: '[flagWords]', found: true },
            ]),
        );
    });

    // cspell:ignore *error* *code* hte colour colum
    test.each`
        word           | languageId   | locale       | ignoreCase | allowCompoundWords | dictName                | dictActive | found    | forbidden | noSuggest | foundWord
        ${'apple'}     | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'en_us'}              | ${true}    | ${true}  | ${false}  | ${false}  | ${'apple'}
        ${'apple'}     | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'en-gb'}              | ${false}   | ${true}  | ${false}  | ${false}  | ${'apple'}
        ${'Apple'}     | ${undefined} | ${undefined} | ${false}   | ${undefined}       | ${'en_us'}              | ${true}    | ${true}  | ${false}  | ${false}  | ${'Apple'}
        ${'Apple'}     | ${undefined} | ${undefined} | ${false}   | ${undefined}       | ${'companies'}          | ${true}    | ${true}  | ${false}  | ${false}  | ${'Apple'}
        ${'Apple'}     | ${undefined} | ${undefined} | ${false}   | ${undefined}       | ${'cpp'}                | ${false}   | ${true}  | ${false}  | ${false}  | ${'apple'}
        ${'café'}      | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'en_us'}              | ${true}    | ${true}  | ${false}  | ${false}  | ${'café'}
        ${'errorcode'} | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'en_us'}              | ${true}    | ${false} | ${false}  | ${false}  | ${undefined}
        ${'errorcode'} | ${undefined} | ${undefined} | ${true}    | ${true}            | ${'en_us'}              | ${true}    | ${true}  | ${false}  | ${false}  | ${'error+code'}
        ${'errorcode'} | ${'cpp'}     | ${undefined} | ${true}    | ${true}            | ${'cpp-compound-words'} | ${true}    | ${true}  | ${false}  | ${false}  | ${'error•code'}
        ${'errorcode'} | ${'cpp'}     | ${undefined} | ${true}    | ${undefined}       | ${'cpp-compound-words'} | ${true}    | ${true}  | ${false}  | ${false}  | ${'error•code'}
        ${'hte'}       | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'en_us'}              | ${true}    | ${false} | ${false}  | ${false}  | ${undefined}
        ${'hte'}       | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'[flagWords]'}        | ${true}    | ${true}  | ${true}   | ${false}  | ${'hte'}
        ${'Colour'}    | ${undefined} | ${undefined} | ${true}    | ${undefined}       | ${'[ignoreWords]'}      | ${true}    | ${true}  | ${false}  | ${true}   | ${'colour'}
        ${'colum'}     | ${undefined} | ${'en'}      | ${true}    | ${undefined}       | ${'en_us'}              | ${true}    | ${false} | ${false}  | ${false}  | ${undefined}
        ${'Colum'}     | ${undefined} | ${'en'}      | ${true}    | ${undefined}       | ${'en_us'}              | ${true}    | ${true}  | ${false}  | ${false}  | ${'Colum'}
        ${'Colum'}     | ${undefined} | ${'en'}      | ${false}   | ${undefined}       | ${'en_us'}              | ${true}    | ${true}  | ${false}  | ${false}  | ${'Colum'}
    `('trace word "$word" in $dictName', testOptions, async (params) => {
        const { word, languageId, ignoreCase, locale, allowCompoundWords } = params;
        const { dictName, dictActive, found, forbidden, noSuggest, foundWord } = params;
        const words = [word];
        const config = await getSettings({ allowCompoundWords, flagWords: ['hte'], ignoreWords: ['colour'] });
        const results = await traceWords(words, config, { locale, languageId, ignoreCase });

        // console.log(JSON.stringify(byName));

        expect(results.filter((a) => a.dictName === dictName)).toEqual(
            ac([
                oc({
                    dictActive,
                    dictName,
                    forbidden,
                    found,
                    foundWord,
                    noSuggest,
                    word,
                }),
            ]),
        );
    });

    // cspell:ignore ammount
    test.each`
        word         | languageId   | locale  | ignoreCase | preferredSuggestions
        ${'ammount'} | ${undefined} | ${'en'} | ${true}    | ${['amount']}
        ${'colour'}  | ${undefined} | ${'en'} | ${true}    | ${['color']}
        ${'colum'}   | ${undefined} | ${'en'} | ${true}    | ${['column']}
        ${'Colum'}   | ${undefined} | ${'en'} | ${true}    | ${['column']}
    `('trace preferredSuggestions word "$word" in $dictName', testOptions, async (params) => {
        const { word, languageId, ignoreCase, locale, preferredSuggestions } = params;
        const words = [word];
        const config = await getSettings({ suggestWords: ['colour:color'] });
        const results = await traceWords(words, config, { locale, languageId, ignoreCase });

        // console.log(JSON.stringify(byName));

        expect(results.filter((r) => !!r.preferredSuggestions)).toEqual(
            ac([
                oc({
                    found: false,
                    foundWord: undefined,
                    word,
                    preferredSuggestions,
                }),
            ]),
        );
    });

    test('tracing with missing dictionary.', testOptions, async () => {
        const words = ['apple'];
        const defaultConfig = await getSettings();
        const dictionaryDefinitions = [
            ...(defaultConfig.dictionaryDefinitions || []),
            {
                name: 'bad dict',
                path: './missing.txt',
            },
        ];
        const config: CSpellSettings = {
            ...defaultConfig,
            dictionaryDefinitions,
        };
        const results = await traceWords(words, config, {});
        expect(Object.keys(results)).not.toHaveLength(0);
        const foundIn = results.filter((r) => r.found);
        expect(foundIn).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    dictName: 'en_us',
                    dictSource: expect.stringMatching(/en_US.(trie|btrie).gz/),
                }),
            ]),
        );

        const resultsWithErrors = results.filter((r) => !!r.errors);
        expect(resultsWithErrors).toHaveLength(1);

        expect(resultsWithErrors).toContainEqual(
            expect.objectContaining({
                dictName: 'bad dict',
                dictSource: path.resolve('missing.txt'),
                dictDisplaySource: pathToFileURL(path.resolve('missing.txt')),
                errors: expect.arrayContaining([
                    expect.objectContaining({
                        message: expect.stringContaining('failed to load'),
                    }),
                ]),
            }),
        );
    });

    test('a substituted dictionary path that fails to load is shown raw', testOptions, async () => {
        const remoteURL = new URL('https://secret.example/secret-value/');
        const provider = createRedirectProvider('trace-test', remoteURL, new URL('placeholders/', import.meta.url));
        const registration = getVirtualFS().registerFileSystemProvider(provider);
        vi.stubEnv('CSPELL_TEST_DIR', remoteURL.href);
        const path = '${env:CSPELL_TEST_DIR}missing.txt';
        const configFile = {
            url: new URL('placeholders/cspell.json', import.meta.url),
            settings: { dictionaryDefinitions: [{ name: 'substituted', path }], dictionaries: ['substituted'] },
        };

        const results = await traceWords(['apple'], configFile, {}).finally(() => registration.dispose());

        const result = results.find((r) => r.dictName === 'substituted');
        expect(result).toEqual(
            oc({ dictSource: path, dictDisplaySource: path, errors: [oc({ message: 'failed to load' })] }),
        );
        expect(JSON.stringify(result)).not.toContain('secret-value');
    });

    test('a substituted dictionary URL that loads is shown without its user name', testOptions, async () => {
        const remoteURL = new URL('https://user:secret-token@example.com/dict/');
        const tempDir = await createTempFolder(import.meta.url, 'raw-path-loads');
        await fs.writeFile(path.join(tempDir, 'words.txt'), 'apple\n');
        const provider = createRedirectProvider('trace-test-loads', remoteURL, pathToFileURL(tempDir + '/'));
        const registration = getVirtualFS().registerFileSystemProvider(provider);
        vi.stubEnv('CSPELL_TEST_DIR', remoteURL.href);
        const raw = '${env:CSPELL_TEST_DIR}words.txt';
        const configFile = {
            url: new URL('placeholders/cspell.json', import.meta.url),
            settings: { dictionaryDefinitions: [{ name: 'substituted', path: raw }], dictionaries: ['substituted'] },
        };

        const results = await traceWords(['apple'], configFile, {}).finally(() => registration.dispose());

        const result = results.find((r) => r.dictName === 'substituted');
        expect(result).toEqual(
            oc({
                found: true,
                dictSource: new URL('words.txt', remoteURL).href,
                dictDisplaySource: new URL('https://example.com/dict/words.txt'),
                errors: undefined,
            }),
        );
    });

    test('tracing with blocked dictionary.', testOptions, async () => {
        const words = ['apple'];
        const defaultConfig = await getSettings();
        const config: CSpellSettings = {
            ...defaultConfig,
            // block en_us dictionary
            dictionaries: [...(defaultConfig.dictionaries || []), '!en_us'],
        };
        const results = await traceWords(words, config, {});
        expect(Object.keys(results)).not.toHaveLength(0);
        const foundIn = results.filter((r) => r.found);
        expect(foundIn).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    dictName: 'en_us',
                    dictActive: false,
                    dictBlocked: true,
                    dictSource: expect.stringMatching(/en_US.(trie|btrie).gz/),
                }),
                expect.objectContaining({
                    dictName: 'en-gb',
                    dictActive: false,
                    dictBlocked: false,
                    dictSource: expect.stringMatching(/en_GB.(trie|btrie).gz/),
                }),
            ]),
        );

        const resultsWithErrors = results.filter((r) => !!r.errors);
        expect(resultsWithErrors).toHaveLength(0);
    });
});

async function getSettings(...settings: CSpellSettings[]): Promise<CSpellSettings> {
    return settings.reduce((a, b) => mergeSettings(a, b), await getDefaultSettings(true));
}

// cspell:ignore unstub
