import fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createRedirectProvider } from 'cspell-io';
import { afterAll, afterEach, beforeAll, describe, expect, onTestFinished, test, vi } from 'vitest';

import { createTempFolder } from '../../../test-util/index.mjs';
import { pathPackageRoot } from '../../../test-util/test.locations.js';
import { getFileSystem, getVirtualFS } from '../../fileSystem.js';
import type {
    DictionaryDefinitionInlineInternal,
    DictionaryDefinitionInternal,
    DictionaryFileDefinitionInternal,
} from '../../Settings/index.js';
import { mapDictDefToInternal } from '../../Settings/index.js';
import { FilePathError } from '../../util/FilePathError.js';
import { EnvSubstitution } from '../../util/substituteEnv.js';
import { clean } from '../../util/util.js';
import type { LoadOptions } from './DictionaryLoader.js';
import { DictionaryLoader } from './DictionaryLoader.js';
vi.mock('../../util/logger');

const __filename = fileURLToPath(import.meta.url);

const root = pathPackageRoot;
const samples = path.join(root, 'samples');

type ErrorResults = Record<string, unknown> | Error;

const di = mapDictDefToInternal;

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe('Validate DictionaryLoader', () => {
    const errorENOENT = { code: 'ENOENT' };
    const unknownFormatError = new Error('Unknown file format');

    const dictionaryLoader = new DictionaryLoader(getFileSystem());

    interface TestLoadEntryNotFound {
        filename: string;
        expectedError: ErrorResults;
    }

    test.each`
        filename                | expectedError
        ${'./notfound.txt'}     | ${oc({ message: 'failed to load', cause: oc(errorENOENT) })}
        ${'./notfound.txt.gz'}  | ${oc({ message: 'failed to load', cause: oc(errorENOENT) })}
        ${'./notfound.trie'}    | ${oc({ message: 'failed to load', cause: oc(unknownFormatError) })}
        ${'./notfound.trie.gz'} | ${oc({ message: 'failed to load', cause: oc(unknownFormatError) })}
    `('load not found $filename', async ({ filename, expectedError }: TestLoadEntryNotFound) => {
        const def: LoadOptions = dDef({
            path: filename,
            name: filename,
        });
        const dictionary = await dictionaryLoader.loadDictionary(def);
        const errors = dictionary.getErrors?.();
        expect(errors).toEqual([expectedError]);
    });

    test('a damaged compressed dictionary fails to load', async () => {
        const file = path.join(await createTempFolder(import.meta.url, 'damaged'), 'damaged.trie.gz');
        const zipped = await fs.readFile(dict('cities.trie.gz'));
        await fs.writeFile(file, zipped.subarray(0, zipped.length / 2));

        const dictionary = await dictionaryLoader.loadDictionary(dDef({ path: file, name: 'damaged' }));
        expect(dictionary.getErrors?.()).toEqual([
            oc({ message: 'failed to load', cause: oc({ message: 'unexpected end of file' }) }),
        ]);
    });

    test.each`
        def                                                                     | raw
        ${{ path: '${env:CSPELL_TEST_DIR}/words.txt' }}                         | ${'${env:CSPELL_TEST_DIR}/words.txt'}
        ${{ path: 'https://${env:CSPELL_TEST_DIR}/words.txt' }}                 | ${'https://${env:CSPELL_TEST_DIR}/words.txt'}
        ${{ path: './dicts', file: '${env:CSPELL_TEST_DIR}.txt' }}              | ${'./dicts/${env:CSPELL_TEST_DIR}.txt'}
        ${{ path: './words.txt', btrie: '${env:CSPELL_TEST_DIR}/words.btrie' }} | ${'${env:CSPELL_TEST_DIR}/words.btrie'}
    `('a path with a variable in settings not read from a config file is never read $raw', async ({ def, raw }) => {
        onTestFinished(() => {
            vi.restoreAllMocks();
            vi.unstubAllEnvs();
        });
        vi.stubEnv('CSPELL_TEST_DIR', 'secret-value');
        const vfs = getFileSystem();
        const readFile = vi.spyOn(vfs, 'readFile');
        const stat = vi.spyOn(vfs, 'stat');
        const loader = new DictionaryLoader(vfs);

        const internalDef = dDef({ name: 'words', ...def }) as DictionaryFileDefinitionInternal;
        const dictionary = await loader.loadDictionary(internalDef);

        const errors = dictionary.getErrors?.();
        expect(errors).toEqual([oc({ message: 'failed to load', uri: raw })]);
        expect(errors?.[0].cause).toBeInstanceOf(FilePathError);
        expect(errors?.[0].cause).toEqual(
            oc({ rawPath: raw, message: 'environment variables are only allowed in a local config file' }),
        );
        expect(dictionary.source).toBe(raw);
        expect([internalDef.path, internalDef.btrie]).toContain(raw);
        expect(readFile).not.toHaveBeenCalled();
        expect(stat).not.toHaveBeenCalled();
        expect(JSON.stringify(errors)).not.toContain('secret-value');
    });

    describe('a remote location from a variable', () => {
        const remoteURL = new URL('https://secret.example/secret-value/');
        const provider = createRedirectProvider('loader-test', remoteURL, pathToFileURL(path.join(root, 'temp/')));
        let dispose: (() => void) | undefined;

        beforeAll(() => {
            dispose = getVirtualFS().registerFileSystemProvider(provider).dispose;
        });

        afterAll(() => dispose?.());

        afterEach(() => {
            vi.unstubAllEnvs();
        });

        test('a substituted path that fails to load is named by its raw path', async () => {
            const raw = '${env:CSPELL_TEST_DIR}missing.txt';
            vi.stubEnv('CSPELL_TEST_DIR', remoteURL.href);
            const def = substitutedDef({ name: 'substituted', path: raw });

            const dictionary = await dictionaryLoader.loadDictionary(def);

            const errors = dictionary.getErrors?.();
            expect(dictionary.source).toBe(raw);
            expect(errors).toEqual([
                oc({ message: 'failed to load', uri: raw, cause: oc({ message: `Failed to read "${raw}"` }) }),
            ]);
            expect(JSON.stringify(errors)).not.toContain('secret-value');
        });

        test('a substituted path that loads keeps its resolved source', async () => {
            const raw = '${env:CSPELL_TEST_DIR}loader-raw/words.txt';
            await fs.mkdir(path.join(root, 'temp/loader-raw'), { recursive: true });
            await fs.writeFile(path.join(root, 'temp/loader-raw/words.txt'), 'apple\n');
            vi.stubEnv('CSPELL_TEST_DIR', remoteURL.href);
            const def = substitutedDef({ name: 'substituted', path: raw });

            const dictionary = await dictionaryLoader.loadDictionary(def);

            expect(dictionary.has('apple')).toBe(true);
            expect(dictionary.source).toBe(new URL('loader-raw/words.txt', remoteURL).href);
        });

        test('a dictionary at the same location as a substituted one keeps its own path', async () => {
            const raw = '${env:CSPELL_TEST_DIR}shared/missing.txt';
            const file = new URL('shared/missing.txt', remoteURL).href;
            vi.stubEnv('CSPELL_TEST_DIR', remoteURL.href);
            const substituted = substitutedDef({ name: 'substituted', path: raw });
            const plain = dDef({ name: 'plain', path: file });

            const [dictSubstituted, dictPlain] = await Promise.all([
                dictionaryLoader.loadDictionary(substituted),
                dictionaryLoader.loadDictionary(plain),
            ]);

            expect(dictSubstituted.source).toBe(raw);
            expect(dictPlain.getErrors?.()).toEqual([oc({ message: 'failed to load', uri: file })]);
        });

        test('a dictionary without a name is named from its raw path', () => {
            vi.stubEnv('CSPELL_TEST_DIR', path.join(root, 'temp', 'secret-words.txt'));
            const def = substitutedDef({ path: '${env:CSPELL_TEST_DIR}' } as DDef);

            expect(def.name).toBe('${env:CSPELL_TEST_DIR}');
        });

        test('a substituted path that names a local file is not kept', () => {
            vi.stubEnv('CSPELL_TEST_DIR', path.join(root, 'temp'));
            const def = substitutedDef({ name: 'substituted', path: '${env:CSPELL_TEST_DIR}/missing.txt' });

            expect(def).toEqual(oc({ path: path.join(root, 'temp', 'missing.txt') }));
            expect(JSON.stringify(def)).not.toContain('${env:');
        });
    });

    test.each`
        filename
        ${'./notfound.txt'}
        ${'./notfound.txt.gz'}
        ${'./notfound.trie'}
        ${'./notfound.trie.gz'}
    `('loadDictionary not found $filename', async ({ filename }: { filename: string }) => {
        const def: LoadOptions = dDef({
            path: filename,
            name: filename,
        });
        const dict = await dictionaryLoader.loadDictionary(def);
        expect(dict.getErrors?.()).toHaveLength(1);
    });

    function nfd(s: string): string {
        return s.normalize('NFD');
    }

    function nfc(s: string): string {
        return s.normalize('NFC');
    }

    const csharpDictExt = require.resolve('@cspell/dict-csharp/cspell-ext.json');
    const csharp = path.join(path.dirname(csharpDictExt), 'dict/csharp.txt.gz');

    // cspell:ignore aujourd’hui

    test.each`
        testCase            | file                          | options          | word               | maxAge       | hasWord  | hasErrors
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'apple'}         | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'class:name'}    | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'class'}         | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'name'}          | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'left-right'}    | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 5 }}   | ${'apple'}         | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'S' }} | ${'pear'}          | ${undefined} | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'strawberry'}    | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'left-right'}    | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'left'}          | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'class:name'}    | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'name'}          | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'two words'}     | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'words'}         | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'aujourd’hui'}   | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'W' }} | ${'strawberry'}    | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'W' }} | ${'left-right'}    | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'W' }} | ${'left'}          | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'W' }} | ${'class:name'}    | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'W' }} | ${'name'}          | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'W' }} | ${'aujourd’hui'}   | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'two words'}     | ${1}         | ${false} | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{ type: 'C' }} | ${'words'}         | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'tree'}          | ${1}         | ${false} | ${false}
        ${'unknown loader'} | ${sample('words.txt')}        | ${{ type: 5 }}   | ${'apple'}         | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'left-right'}    | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${nfd('Geschäft')} | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${nfc('Geschäft')} | ${1}         | ${true}  | ${false}
        ${'sample words'}   | ${sample('words.txt')}        | ${{}}            | ${'geschaft'}      | ${1}         | ${true}  | ${false}
        ${'missing file'}   | ${'./missing_dictionary.txt'} | ${{}}            | ${'apple'}         | ${1}         | ${false} | ${true}
        ${'missing file'}   | ${'./missing_dictionary.txt'} | ${{ type: 'S' }} | ${'pear'}          | ${undefined} | ${false} | ${true}
        ${'missing file'}   | ${'./missing_dictionary.txt'} | ${{ type: 'C' }} | ${'strawberry'}    | ${1}         | ${false} | ${true}
        ${'missing file'}   | ${'./missing_dictionary.txt'} | ${{}}            | ${'tree'}          | ${1}         | ${false} | ${true}
        ${'csharp type {}'} | ${csharp}                     | ${{}}            | ${'const'}         | ${1}         | ${true}  | ${false}
        ${'csharp type S'}  | ${csharp}                     | ${{ type: 'S' }} | ${'const'}         | ${1}         | ${true}  | ${false}
        ${'csharp type C'}  | ${csharp}                     | ${{ type: 'C' }} | ${'const'}         | ${1}         | ${true}  | ${false}
    `(
        'loadDictionary $testCase $word $options',
        async ({
            file,
            options,
            word,
            maxAge,
            hasWord,
            hasErrors,
        }: {
            file: string;
            options: LoadOptions;
            word: string;
            maxAge: number | undefined;
            hasWord: boolean;
            hasErrors: boolean;
        }) => {
            await dictionaryLoader.refreshCacheEntries(maxAge, Date.now());
            const def = { ...options, path: file };
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.has(word)).toBe(hasWord);
            expect(!!d.getErrors?.().length).toBe(hasErrors);
        },
    );

    test.each`
        testCase                        | word               | hasWord  | ignoreCase
        ${''}                           | ${'apple'}         | ${true}  | ${true}
        ${''}                           | ${'pear'}          | ${true}  | ${true}
        ${''}                           | ${'strawberry'}    | ${true}  | ${true}
        ${''}                           | ${'tree'}          | ${false} | ${true}
        ${''}                           | ${'left-right'}    | ${true}  | ${true}
        ${''}                           | ${'left'}          | ${false} | ${true}
        ${''}                           | ${'right'}         | ${false} | ${true}
        ${'with apart accent over "a"'} | ${nfd('Geschäft')} | ${true}  | ${false}
        ${'with accent ä'}              | ${nfc('Geschäft')} | ${true}  | ${false}
        ${'with apart accent over "a"'} | ${nfd('Geschäft')} | ${true}  | ${true}
        ${'with accent ä'}              | ${nfc('Geschäft')} | ${true}  | ${true}
        ${'no case'}                    | ${'geschaft'}      | ${true}  | ${true}
        ${'not found because of case'}  | ${'geschaft'}      | ${false} | ${false}
    `(
        'dict has word $testCase $word',
        async ({ word, hasWord, ignoreCase }: { word: string; hasWord: boolean; ignoreCase?: boolean }) => {
            const file = sample('words.txt');
            const d = await dictionaryLoader.loadDictionary(dDef({ name: 'words', path: file }));
            expect(d.has(word, clean({ ignoreCase }))).toBe(hasWord);
        },
    );

    describe('data: URLs', () => {
        const words = 'data:text/plain;filename=words.txt,';

        // cspell:ignore zzqwerd
        test.each`
            header      | content                 | word           | hasWord
            ${'data:,'} | ${'zzqwerd\napple'}     | ${'zzqwerd'}   | ${true}
            ${'data:,'} | ${'zzqwerd\napple'}     | ${'pear'}      | ${false}
            ${words}    | ${'zzqwerd\napple'}     | ${'apple'}     | ${true}
            ${words}    | ${'zzqwerd\nfile.trie'} | ${'zzqwerd'}   | ${true}
            ${words}    | ${'zzqwerd\nfile.trie'} | ${'file.trie'} | ${true}
            ${words}    | ${'zzqwerd\na.trie.gz'} | ${'zzqwerd'}   | ${true}
        `('load words from $header $content, has $word', async ({ header, content, word, hasWord }) => {
            const path = header + encodeURIComponent(content);
            const d = await dictionaryLoader.loadDictionary(dDef({ name: 'embedded', path }));
            expect(d.getErrors?.() ?? []).toEqual([]);
            expect(d.has(word)).toBe(hasWord);
        });

        test.each`
            header                                         | file
            ${'application/gzip;filename=cities.trie.gz'}  | ${'cities.trie.gz'}
            ${'application/vnd.cspell.dictionary+trie.gz'} | ${'cities.trie.gz'}
            ${'text/plain;filename=cities.trie'}           | ${'cities.trie'}
            ${'application/vnd.cspell.dictionary+trie'}    | ${'cities.trie'}
        `('load a trie from data:$header', async ({ header, file }) => {
            const content = await fs.readFile(dict(file), 'base64');
            const path = `data:${header};base64,${content}`;
            const d = await dictionaryLoader.loadDictionary(dDef({ name: 'embedded', path }));
            const expected = await dictionaryLoader.loadDictionary(dDef({ name: 'cities', path: dict(file) }));
            expect(d.getErrors?.() ?? []).toEqual([]);
            expect(d.size).toBe(expected.size);
            expect(d.has('amsterdam')).toBe(true);
            expect(d.has('trie')).toBe(false);
        });

        test('load words after a comma that is not encoded', async () => {
            const path = words + '# one, two%0A' + 'zzqwerd';
            const d = await dictionaryLoader.loadDictionary(dDef({ name: 'embedded', path }));
            expect(d.has('zzqwerd')).toBe(true);
        });

        test('is not loaded again', async () => {
            const def = dDef({ name: 'embedded', path: words + 'apple' });
            const d = await dictionaryLoader.loadDictionary(def);
            await dictionaryLoader.refreshCacheEntries(0);
            expect(await dictionaryLoader.loadDictionary(def)).toBe(d);
        });
    });

    test.each`
        def                                                | word      | hasWord
        ${dDef({ name: 'words', words: ['New', 'York'] })} | ${'York'} | ${true}
    `('sync load inline dict has word $def $word', async ({ def, word, hasWord }) => {
        const d = await dictionaryLoader.loadDictionary(def);
        expect(d.has(word)).toBe(hasWord);
    });

    test.each`
        type         | hasWord
        ${'T'}       | ${true}
        ${undefined} | ${false}
    `('type $type reads a trie file without `.trie` in its name as a trie: $hasWord', async ({ type, hasWord }) => {
        const file = path.join(root, 'temp/loader-type-t/cities.dic');
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.copyFile(dict('cities.trie'), file);
        const d = await dictionaryLoader.loadDictionary(dDef({ name: `cities-${type}`, path: file, type }));
        expect(d.has('London')).toBe(hasWord);
    });

    // cspell:ignore İnceleme Ispanak İSTANBUL turkish
    test.each`
        locale       | word          | ignoreCase | hasWord
        ${'tr-TR'}   | ${'İnceleme'} | ${true}    | ${true}
        ${'tr-TR'}   | ${'Ispanak'}  | ${true}    | ${true}
        ${'tr-TR'}   | ${'İSTANBUL'} | ${false}   | ${true}
        ${'tr_TR'}   | ${'İnceleme'} | ${true}    | ${true}
        ${'en,tr'}   | ${'İnceleme'} | ${true}    | ${false}
        ${'*'}       | ${'İnceleme'} | ${true}    | ${false}
        ${undefined} | ${'İnceleme'} | ${true}    | ${false}
    `(
        'dictionaryInformation.locale $locale has $word ignoreCase: $ignoreCase',
        async ({ locale, word, ignoreCase, hasWord }) => {
            const def = dDef({
                name: `turkish-${locale}`,
                path: sample('turkish-words.txt'),
                ...(locale ? { dictionaryInformation: { locale } } : {}),
            });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.has(word, { ignoreCase })).toBe(hasWord);
        },
    );

    describe('kind', () => {
        test('kind: ignore-words behaves like noSuggest', async () => {
            const def = dDef({ name: 'words', path: sample('words.txt'), kind: 'ignore-words' });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.has('apple')).toBe(true);
            expect(d.isForbidden('apple')).toBe(false);
            expect(d.find('apple')).toEqual(oc({ found: 'apple', forbidden: false, noSuggest: true }));
        });

        test('kind: words with suggestions.', async () => {
            const def = dDef({ name: 'words', path: sample('words.txt'), kind: 'words', ignoreForbiddenWords: true });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.has('apple')).toBe(true);
            expect(d.isForbidden('apple')).toBe(false);
            expect(d.find('apple')).toEqual(oc({ found: 'apple', forbidden: false, noSuggest: false }));
            expect(d.isForbidden('colour')).toBe(false);
            expect(d.getPreferredSuggestions?.('colour')).toEqual([{ cost: 1, isPreferred: true, word: 'color' }]);
            expect(d.find('colour')).toEqual(undefined);
        });

        test('kind: ignore-words will suggest fixes', async () => {
            const def = dDef({ name: 'ignore-words', path: sample('ignore-words.txt'), kind: 'ignore-words' });
            const d = await dictionaryLoader.loadDictionary(def);
            // cspell:ignore colour:color
            expect(d.getPreferredSuggestions?.('colour')).toEqual([{ cost: 1, isPreferred: true, word: 'color' }]);
        });

        test('kind: suggest-words provides suggestions without adding words', async () => {
            const def = dDef({ name: 'suggest-words', path: sample('ignore-words.txt'), kind: 'suggest-words' });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.has('colour')).toBe(false);
            expect(d.isForbidden('colour')).toBe(false);
            expect(d.find('colour')).toEqual(undefined);
            // cspell:ignore colour:color
            expect(d.getPreferredSuggestions?.('colour')).toEqual([{ cost: 1, isPreferred: true, word: 'color' }]);
        });

        test('kind: flag-words $type uses FlagWordsDictionary', async () => {
            const def = dDef({ name: 'flag-words', path: sample('flag-words.txt'), kind: 'flag-words' });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.isForbidden('whilst')).toBe(true);
            expect(d.isForbidden('Whilst')).toBe(true);
            expect(d.isForbidden('grumpy')).toBe(true);
            expect(d.isForbidden('english')).toBe(true);
            expect(d.isForbidden('English')).toBe(false);
            expect(d.isForbidden('cSpell')).toBe(true);
            expect(d.isForbidden('cspell')).toBe(false);
            expect(d.getPreferredSuggestions?.('english')?.map((p) => p.word)).toEqual(['English']);
            expect(d.has('whilst')).toBe(false);
            expect(d.has('apple')).toBe(false);
            expect(d.has('English')).toBe(false);
        });

        test('kind: flag-words $type uses FlagWordsDictionary ignoreForbiddenWords', async () => {
            const def = dDef({
                name: 'flag-words',
                path: sample('flag-words.txt'),
                kind: 'flag-words',
                ignoreForbiddenWords: true,
            });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.isForbidden('english')).toBe(true);
            expect(d.getPreferredSuggestions?.('english')?.map((p) => p.word)).toEqual(['English']);
        });

        test('kind: flag-words $type uses FlagWordsDictionary trie', async () => {
            const def = dDef({ name: 'flag-cities', path: dict('cities.trie.gz'), kind: 'flag-words' });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.isForbidden('London')).toBe(true);
            expect(d.isForbidden('Paris')).toBe(true);
            expect(d.isForbidden('Berlin')).toBe(false);
        });

        test('kind: suggest-words $type uses SuggestDictionary trie', async () => {
            const def = dDef({ name: 'suggest-cities', path: dict('cities.trie.gz'), kind: 'suggest-words' });
            const d = await dictionaryLoader.loadDictionary(def);
            expect(d.has('London')).toBe(false);
            expect(d.isForbidden('London')).toBe(false);
        });
    });

    // cspell:ignore Geschäft geschaft
});

function sample(file: string): string {
    return path.join(samples, file);
}

function dict(file: string): string {
    const dictDir = path.join(root, '../../fixtures/Samples/dicts');
    return path.resolve(dictDir, file);
}

interface DDefFile extends Partial<DictionaryFileDefinitionInternal> {
    name: string;
    path: string;
}

type DDef = DDefFile | DictionaryDefinitionInlineInternal;

function dDef(opts: DDef): DictionaryDefinitionInternal {
    const def = di(opts, pathToFileURL(__filename));
    return def;
}

/**
 * A definition read from a config file, with `${env:NAME}` replaced in its paths.
 */
function substitutedDef(opts: DDef): DictionaryDefinitionInternal {
    const configUrl = pathToFileURL(__filename);
    return di(opts, configUrl, new EnvSubstitution(configUrl, true));
}

// cspell:ignore unstub
