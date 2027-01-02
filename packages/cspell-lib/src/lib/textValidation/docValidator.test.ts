import assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

import type { CSpellUserSettings } from '@cspell/cspell-types';
import { startTestHttpServer } from '@internal/test-http-server';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../../test-util/test.helper.mjs';
import { pathPackageFixtures, pathPackageRoot, pathRepoTestFixtures } from '../../test-util/test.locations.js';
import type { TextDocument } from '../Models/TextDocument.js';
import { createTextDocument } from '../Models/TextDocument.js';
import type { ValidationIssue } from '../Models/ValidationIssue.js';
import type { WordSuggestion } from '../suggestions.js';
import { AutoCache } from '../util/simpleCache.js';
import { toUri } from '../util/Uri.js';
import type { DocumentValidatorOptions } from './docValidator.js';
import { __testing__, DocumentValidator, shouldCheckDocument } from './docValidator.js';
import { calcTextInclusionRanges } from './textValidator.js';

vi.mock('./textValidator.js', async (importOriginal) => {
    const actual = await importOriginal<typeof import('./textValidator.js')>();
    return { ...actual, calcTextInclusionRanges: vi.fn(actual.calcTextInclusionRanges) };
});

const __filename = fileURLToPath(import.meta.url);

const docCache = new AutoCache(_loadDoc, 100);
const fixturesDir = pathPackageFixtures;

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const ac = (...params: Parameters<typeof expect.arrayContaining>) => expect.arrayContaining(...params);
const sc = (s: string) => expect.stringContaining(s);

const { sanitizeSuggestion } = __testing__;

const timeout = 10_000;

describe('docValidator', () => {
    test('DocumentValidator', () => {
        const doc = td(__filename, '/** This is some code */');
        const dVal = new DocumentValidator(doc, {}, {});
        expect(dVal.document).toBe(doc);
    });

    test('getCheckedTextRanges', async () => {
        const text = '/** This is some code */';
        const doc = td(__filename, text);
        const dVal = new DocumentValidator(doc, {}, {});
        await dVal.prepare();
        expect(dVal.getCheckedTextRanges()).toEqual([{ startPos: 0, endPos: text.length }]);
    });

    test('substitutions can join words across ignored text', async () => {
        const doc = td('file:///issue-8962.md', 'Fu&shy;ture', 'markdown'); // cspell:ignore ture
        const settings: CSpellUserSettings = {
            substitutionDefinitions: [{ name: 'soft-hyphen', entries: [['&shy;', '']] }],
            substitutions: ['soft-hyphen'],
        };
        const dVal = new DocumentValidator(doc, { generateSuggestions: false, noConfigSearch: true }, settings);
        await dVal.prepare();

        expect(dVal.checkDocument()).toEqual([]);
    });

    test.each`
        desc                                         | stopConfigSearchAt                                                            | expected
        ${'uses the config above without a stop'}    | ${undefined}                                                                  | ${['hello']}
        ${'ignores the config above the stop'}       | ${[fixDirURL('stop-config-search/project')]}                                  | ${[]}
        ${'uses the config in an inclusive stop'}    | ${[fixDirURL('stop-config-search')]}                                          | ${['hello']}
        ${'ignores the config in an exclusive stop'} | ${[{ url: fixDirURL('stop-config-search'), exclusive: true }]}                | ${[]}
        ${'stops at the first stop it reaches'}      | ${[fixDirURL('stop-config-search'), fixDirURL('stop-config-search/project')]} | ${[]}
    `('checkDocument $desc', async ({ stopConfigSearchAt, expected }) => {
        const doc = await loadDoc(fix('stop-config-search/project/notes.md'));
        const dVal = new DocumentValidator(doc, { generateSuggestions: false, stopConfigSearchAt }, {});
        await dVal.prepare();
        expect(dVal.checkDocument().map((issue) => issue.text)).toEqual(expected);
    });

    describe('include ranges for a document that is not checked', () => {
        // cspell:ignore wrngwrd
        const text = 'This has a wrngwrd.';
        const settings: CSpellUserSettings = { enabled: false };
        const options: DocumentValidatorOptions = { generateSuggestions: false, noConfigSearch: true };

        afterEach(() => {
            vi.mocked(calcTextInclusionRanges).mockClear();
        });

        test('are not calculated', async () => {
            vi.mocked(calcTextInclusionRanges).mockClear();
            const dVal = new DocumentValidator(td('file:///not-checked.txt', text), options, settings);
            await dVal.prepare();

            expect(dVal.shouldCheckDocument()).toBe(false);
            expect(dVal.checkDocument()).toEqual([]);
            expect(calcTextInclusionRanges).not.toHaveBeenCalled();
        });

        test('are calculated once when the check is forced', async () => {
            const dVal = new DocumentValidator(td('file:///not-checked.txt', text), options, settings);
            await dVal.prepare();
            vi.mocked(calcTextInclusionRanges).mockClear();

            expect(dVal.checkDocument(true)).toEqual([oc({ text: 'wrngwrd' })]);
            expect(dVal.getCheckedTextRanges()).toEqual([{ startPos: 0, endPos: text.length }]);
            expect(calcTextInclusionRanges).toHaveBeenCalledTimes(1);
        });

        test('are not calculated when the text is updated', async () => {
            const dVal = new DocumentValidator(td('file:///not-checked.txt', text), options, settings);
            await dVal.prepare();
            vi.mocked(calcTextInclusionRanges).mockClear();

            await dVal.updateDocumentText('This has another wrngwrd.');

            expect(dVal.checkDocument()).toEqual([]);
            expect(calcTextInclusionRanges).not.toHaveBeenCalled();
        });
    });

    // cspell:ignore fnptrvalue fnptr
    describe('softWordBreaks', () => {
        test('an unknown compound word is flagged by default', async () => {
            const doc = td('file:///soft-word-break.txt', 'const fnptrvalue = null');
            const settings: CSpellUserSettings = { words: ['fnptr'] };
            const dVal = new DocumentValidator(doc, { generateSuggestions: false, noConfigSearch: true }, settings);
            await dVal.prepare();

            expect(extractRawText(doc.text, dVal.checkDocument())).toEqual(['fnptrvalue']);
        });

        test('an enabled soft word break rule splits a compound word so both halves are checked', async () => {
            const doc = td('file:///soft-word-break.txt', 'const fnptrvalue = null');
            const settings: CSpellUserSettings = {
                words: ['fnptr'],
                softWordBreakDefinitions: { fnPtr: '^fnptr|' },
                softWordBreaks: { fnPtr: true },
            };
            const dVal = new DocumentValidator(doc, { generateSuggestions: false, noConfigSearch: true }, settings);
            await dVal.prepare();

            expect(dVal.checkDocument()).toEqual([]);
        });

        test('a defined but disabled soft word break rule has no effect', async () => {
            const doc = td('file:///soft-word-break.txt', 'const fnptrvalue = null');
            const settings: CSpellUserSettings = {
                words: ['fnptr'],
                softWordBreakDefinitions: { ptr: '^fnptr|' },
                softWordBreaks: { ptr: false },
            };
            const dVal = new DocumentValidator(doc, { generateSuggestions: false, noConfigSearch: true }, settings);
            await dVal.prepare();

            expect(extractRawText(doc.text, dVal.checkDocument())).toEqual(['fnptrvalue']);
        });
    });

    test.each`
        filename
        ${__filename}
        ${path.join(pathPackageRoot, 'package.json')}
    `('DocumentValidator prepare $filename', async ({ filename }) => {
        const doc = await loadDoc(filename);
        const dVal = new DocumentValidator(doc, {}, {});
        expect(dVal.ready).toBe(false);
        await expect(dVal.prepare()).resolves.toBeUndefined();
        expect(dVal.ready).toBe(true);
    });

    // cspell:ignore Helllo grrrr dockblock

    test.each`
        filename                                   | startText       | endText      | expected
        ${__filename}                              | ${'__filename'} | ${undefined} | ${[]}
        ${fix('sample-with-errors.ts')}            | ${"'H"}         | ${"'"}       | ${[oc({ text: 'Helllo' })]}
        ${fix('sample-with-errors.ts')}            | ${'/**'}        | ${'*/'}      | ${[oc({ text: 'dockblock' })]}
        ${fix('sample-with-errors.ts')}            | ${'main'}       | ${undefined} | ${[]}
        ${fix('sample-with-cspell-directives.ts')} | ${'grrrr'}      | ${undefined} | ${[]}
    `(
        'checkText async $filename "$startText"',
        async ({ filename, startText, endText, expected }) => {
            const doc = await loadDoc(filename);
            const dVal = new DocumentValidator(doc, {}, {});
            await dVal.prepare();
            const startOffset = doc.text.indexOf(startText);
            const endOffset = endText
                ? doc.text.indexOf(endText, startOffset + startText.length) + endText.length
                : startOffset + startText.length;
            assert(startOffset >= 0);
            const range = [startOffset, endOffset] as const;
            const text = doc.text.slice(startOffset, endOffset);
            expect(dVal.checkText(range, text, [])).toEqual(expected);
            expect(dVal.prepTime).toBeGreaterThan(0);
        },
        timeout,
    );

    test('checkText with a dictionary from a server', async () => {
        await using server = await startTestHttpServer({
            '/words.txt.gz': { body: gzipSync('Helllo\n') },
        });
        const settings: CSpellUserSettings = {
            dictionaryDefinitions: [{ name: 'remote-words', path: server.url('/words.txt.gz').href }],
            dictionaries: ['remote-words'],
        };
        const text = 'Helllo grrrr';
        const doc = td('file:///example.txt', text);
        const dVal = new DocumentValidator(doc, { generateSuggestions: false, noConfigSearch: true }, settings);
        await dVal.prepare();
        expect(dVal.errors).toEqual([]);
        expect(dVal.checkText([0, text.length], text, [])).toEqual([oc({ text: 'grrrr' })]);
    });

    test.each`
        filename                                       | expected
        ${fix('IntlSegmentText/example.md')}           | ${[]}
        ${fix('IntlSegmentText/thai-soft-hyphen.txt')} | ${[]}
    `(
        'checkText async $filename "$startText"',
        async ({ filename, expected }) => {
            const doc = await loadDoc(filename);
            const dVal = new DocumentValidator(doc, {}, {});
            await dVal.prepare();
            const startOffset = 0;
            const endOffset = doc.text.length;
            assert(startOffset >= 0);
            const range = [startOffset, endOffset] as const;
            const text = doc.text.slice(startOffset, endOffset);
            expect(dVal.checkText(range, text, [])).toEqual(expected);
            expect(dVal.errors).toEqual([]);
            expect(dVal.prepTime).toBeGreaterThan(0);
        },
        timeout,
    );

    test.each`
        filename                                   | text            | configFile            | expected
        ${__filename}                              | ${'__filename'} | ${undefined}          | ${[]}
        ${fix('sample-with-errors.ts')}            | ${'Helllo'}     | ${undefined}          | ${[oc({ text: 'Helllo' })]}
        ${fix('sample-with-errors.ts')}            | ${'Helllo'}     | ${fix('cspell.json')} | ${[oc({ text: 'Helllo' })]}
        ${fix('sample-with-errors.ts')}            | ${'main'}       | ${undefined}          | ${[]}
        ${fix('sample-with-cspell-directives.ts')} | ${'grrrr'}      | ${undefined}          | ${[]}
    `('checkText sync $filename "$text"', async ({ filename, text, expected, configFile }) => {
        const doc = await loadDoc(filename);
        const dVal = new DocumentValidator(doc, { configFile }, {});
        await dVal.prepare();
        expect(dVal.errors).toEqual([]);
        expect(dVal.getDictionaryErrors()).toEqual(undefined);
        const offset = doc.text.indexOf(text);
        assert(offset >= 0);
        const range = [offset, offset + text.length] as const;
        expect(dVal.checkText(range, text, [])).toEqual(expected);
        expect(dVal.prepTime).toBeGreaterThan(0);
    });

    test.each`
        filename                        | text        | expected
        ${fix('sample-with-errors.ts')} | ${'Helllo'} | ${[oc({ text: 'Helllo', suggestions: ac(['hello']) })]}
    `('checkText suggestions $filename "$text"', async ({ filename, text, expected }) => {
        const doc = await loadDoc(filename);
        const dVal = new DocumentValidator(doc, { generateSuggestions: true }, { suggestionsTimeout: 10_000 });
        await dVal.prepare();
        const offset = doc.text.indexOf(text);
        assert(offset >= 0);
        const range = [offset, offset + text.length] as const;
        const result = dVal.checkText(range, text, []);
        expect(result).toEqual(expected);
        expect(dVal.prepTime).toBeGreaterThan(0);
    });

    test.each`
        filename                        | text        | expected
        ${fix('sample-with-errors.ts')} | ${'Helllo'} | ${[oc({ text: 'Helllo', suggestions: ac(['hello']) })]}
    `('checkText Async suggestions $filename "$text"', async ({ filename, text, expected }) => {
        const doc = await loadDoc(filename);
        const dVal = new DocumentValidator(doc, { generateSuggestions: true }, { suggestionsTimeout: 10_000 });
        await dVal.prepare();
        expect(dVal.errors).toEqual([]);
        expect(dVal.getDictionaryErrors()).toEqual(undefined);
        const offset = doc.text.indexOf(text);
        assert(offset >= 0);
        const range = [offset, offset + text.length] as const;
        const result = dVal.checkText(range, text, []);
        expect(result).toEqual(expected);
        expect(dVal.prepTime).toBeGreaterThan(0);
    });

    // cspell:ignore İncelemee inceleme İnceleme
    test.each([true, false])('uses the dictionary locale with generateSuggestions: %s', async (generateSuggestions) => {
        const text = 'İncelemee';
        const doc = td('file:///turkish.txt', text, 'plaintext');
        const settings: CSpellUserSettings = {
            language: 'en,tr',
            loadDefaultConfiguration: false,
            unknownWords: 'report-simple',
            dictionaries: ['turkish'],
            dictionaryDefinitions: [
                {
                    name: 'turkish',
                    path: path.join(pathPackageRoot, 'samples', 'turkish-words.txt'),
                    dictionaryInformation: { locale: 'tr-TR' },
                },
            ],
        };
        const validator = new DocumentValidator(doc, { generateSuggestions, noConfigSearch: true }, settings);
        await validator.prepare();

        expect(validator.checkDocument()).toEqual([
            oc({ text, suggestionsEx: [{ word: 'inceleme', wordAdjustedToMatchCase: 'İnceleme' }] }),
        ]);
    });

    test('uses the dictionary locale for preferred suggestions', async () => {
        const directory = await createTempFolder(import.meta.url, 'preferred-suggestions');
        const dictionary = path.join(directory, 'turkish.txt');
        const text = 'İncelemee';
        await fs.writeFile(dictionary, `:${text}:inceleme\n`);
        const doc = td('file:///turkish.txt', text, 'plaintext');
        const settings: CSpellUserSettings = {
            language: 'en,tr',
            loadDefaultConfiguration: false,
            dictionaries: ['turkish'],
            dictionaryDefinitions: [{ name: 'turkish', path: dictionary, dictionaryInformation: { locale: 'tr-TR' } }],
        };
        const validator = new DocumentValidator(doc, { generateSuggestions: false, noConfigSearch: true }, settings);
        await validator.prepare();

        expect(validator.checkDocument()).toEqual([
            oc({ text, suggestionsEx: [{ word: 'inceleme', wordAdjustedToMatchCase: 'İnceleme', isPreferred: true }] }),
        ]);
    });

    // cspell:ignore kount naame colector Reciever reciever recievers serrors sissues
    test.each`
        filename                                         | maxDuplicateProblems | expectedIssues                                                                                                                                                                                | expectedRawIssues
        ${fix('sample-with-errors.ts')}                  | ${undefined}         | ${['dockblock', 'Helllo']}                                                                                                                                                                    | ${undefined}
        ${fix('sample-with-many-errors.ts')}             | ${undefined}         | ${['reciever', 'naame', 'naame', 'naame', 'reciever', 'Reciever', 'naame', 'Reciever', 'naame', 'kount', 'Reciever', 'kount', 'colector', 'recievers', 'Reciever', 'recievers', 'recievers']} | ${undefined}
        ${fix('sample-with-many-errors.ts')}             | ${1}                 | ${['reciever', 'naame', 'Reciever', 'kount', 'colector', 'recievers']}                                                                                                                        | ${undefined}
        ${fix('parser/sample.ts')}                       | ${1}                 | ${['serrors', 'sissues']}                                                                                                                                                                     | ${['\\x73errors', '\\u0073issues']}
        ${fix('sample-with-directives-errors.ts')}       | ${1}                 | ${['disable-prev', 'ignored', 'world', 'enable-line']}                                                                                                                                        | ${undefined}
        ${tFix('issues/issue-4811/#local/README.md')}    | ${undefined}         | ${[]}                                                                                                                                                                                         | ${undefined}
        ${tFix('issues/issue-4811/#local/version@2.md')} | ${undefined}         | ${['marrkdown']}                                                                                                                                                                              | ${undefined /* cspell:disable-line */}
        ${fixDict('supportNonStrictSearches/test.txt')}  | ${undefined}         | ${['paris']}                                                                                                                                                                                  | ${undefined}
        ${fixSubs('README.md')}                          | ${undefined}         | ${['Fréchet']}                                                                                                                                                                                | ${["Fr\\'echet"] /* cspell:disable-line */}
    `(
        'checkDocument $filename $maxDuplicateProblems',
        async ({ filename, maxDuplicateProblems, expectedIssues, expectedRawIssues }) => {
            const doc = await loadDoc(filename);
            const dVal = new DocumentValidator(doc, { generateSuggestions: false }, { maxDuplicateProblems });
            await dVal.prepare();
            expect(dVal.errors).toEqual([]);
            expect(dVal.getDictionaryErrors()).toEqual(undefined);
            const r = dVal.checkDocument();

            expect(r.map((issue) => issue.text)).toEqual(expectedIssues);
            expect(extractRawText(doc.text, r)).toEqual(expectedRawIssues ?? expectedIssues);
        },
    );

    // cspell:disable
    const expectedIssues = {
        WOX_Permissions: [
            'Versionm',
            'explicitily',
            'instancename',
            'Dbase',
            'dbase',
            'Dbase',
            'enumroles',
            'Dbase',
            'foregroundcolor',
            'Dbase',
            'explicitily',
            'Dbase',
            'permissionstate',
            'permissiontype',
            'objectname',
            'Lsvr',
            'Lsvr',
            'foregroundcolor',
            'adgroupmember',
            'foregroundcolor',
        ],
    };
    // cspell:enable

    test.each`
        filename                                               | maxDuplicateProblems | expectedIssues                    | expectedRawIssues
        ${tFix('issues/issue-5222/README.md')}                 | ${undefined}         | ${[]}                             | ${undefined}
        ${fix('sample-files-with-issues/WOX_Permissions.ps1')} | ${undefined}         | ${expectedIssues.WOX_Permissions} | ${expectedIssues.WOX_Permissions}
        ${fixDict('btrie/README.md')}                          | ${undefined}         | ${[]}                             | ${undefined}
    `(
        'checkDocument group2 $filename $maxDuplicateProblems',
        async ({ filename, maxDuplicateProblems, expectedIssues, expectedRawIssues }) => {
            const doc = await loadDoc(filename);
            const dVal = new DocumentValidator(doc, { generateSuggestions: false }, { maxDuplicateProblems });
            await dVal.prepare();
            expect(dVal.errors).toEqual([]);
            expect(dVal.getDictionaryErrors()).toEqual(undefined);
            const r = dVal.checkDocument();

            expect(r.map((issue) => issue.text)).toEqual(expectedIssues);
            expect(extractRawText(doc.text, r)).toEqual(expectedRawIssues ?? expectedIssues);
        },
    );

    test.each`
        filename             | configFile                                                                     | expectedIssues | expectedRawIssues
        ${'btrie/README.md'} | ${'btrie/cspell.config.bundle.mjs'}                                            | ${[]}          | ${undefined}
        ${'btrie/README.md'} | ${fixDir('../dist/test/fixtures/dictionaries/btrie/cspell.config.bundle.mjs')} | ${[]}          | ${undefined}
    `(
        'checkDocument with cspell-vfs $filename $configFile',
        async ({ filename, configFile, expectedIssues, expectedRawIssues }) => {
            const doc = await loadDoc(fixDict(filename));
            const dVal = new DocumentValidator(
                doc,
                { generateSuggestions: false, configFile: fixDict(configFile), noConfigSearch: true },
                {},
            );
            await dVal.prepare();
            expect(dVal.errors).toEqual([]);
            expect(dVal.getDictionaryErrors()).toEqual(undefined);
            const r = dVal.checkDocument();
            expect(dVal.errors).toEqual([]);

            expect(r.map((issue) => issue.text)).toEqual(expectedIssues);
            expect(extractRawText(doc.text, r)).toEqual(expectedRawIssues ?? expectedIssues);
        },
    );

    function mkI(text: string, ...sug: string[]) {
        return { text, suggestionsEx: sug.map((word) => ({ word, isPreferred: true })) };
    }

    test.each`
        filename                               | expectedIssues
        ${fix('sample-with-common-errors.md')} | ${expect.arrayContaining([mkI('acceptible', 'acceptable'), mkI('accidently', 'accidentally')]) /* cspell:disable-line */}
    `('checkDocument with preferred $filename', async ({ filename, maxDuplicateProblems, expectedIssues }) => {
        const doc = await loadDoc(filename);
        const dVal = new DocumentValidator(doc, { generateSuggestions: false }, { maxDuplicateProblems });
        await dVal.prepare();
        const r = dVal.checkDocument().map(({ text, suggestionsEx }) => ({ text, suggestionsEx }));

        expect(r).toEqual(expectedIssues);
    });

    test.each`
        filename                                   | maxDuplicateProblems | expectedIssues                                                                                                                                                                                | expectedRawIssues
        ${fix('sample-with-errors.ts')}            | ${undefined}         | ${['dockblock', 'Helllo']}                                                                                                                                                                    | ${undefined}
        ${fix('sample-with-many-errors.ts')}       | ${undefined}         | ${['reciever', 'naame', 'naame', 'naame', 'reciever', 'Reciever', 'naame', 'Reciever', 'naame', 'kount', 'Reciever', 'kount', 'colector', 'recievers', 'Reciever', 'recievers', 'recievers']} | ${undefined}
        ${fix('sample-with-many-errors.ts')}       | ${1}                 | ${['reciever', 'naame', 'Reciever', 'kount', 'colector', 'recievers']}                                                                                                                        | ${undefined}
        ${fix('parser/sample.ts')}                 | ${1}                 | ${['serrors', 'sissues']}                                                                                                                                                                     | ${['\\x73errors', '\\u0073issues']}
        ${fix('sample-with-directives-errors.ts')} | ${1}                 | ${['disable-prev', 'ignored', 'world', 'enable-line']}                                                                                                                                        | ${undefined}
        ${fix('sample-with-local-words.md')}       | ${undefined}         | ${[]}                                                                                                                                                                                         | ${undefined}
    `(
        'checkDocumentAsync $filename $maxDuplicateProblems',
        async ({ filename, maxDuplicateProblems, expectedIssues, expectedRawIssues }) => {
            const doc = await loadDoc(filename);
            const dVal = new DocumentValidator(doc, { generateSuggestions: false }, { maxDuplicateProblems });
            const r = await dVal.checkDocumentAsync();

            expect(r.map((issue) => issue.text)).toEqual(expectedIssues);
            expect(extractRawText(doc.text, r)).toEqual(expectedRawIssues ?? expectedIssues);
        },
    );

    test('updateDocumentText', async () => {
        // cspell:ignore foor
        const expectedIssues = [
            oc({
                text: 'foor',
                isFound: false,
                isFlagged: false,
                line: { text: 'foor\n', offset: 14, position: { character: 0, line: 3 } },
            }),
        ];
        const doc = td('files://words.txt', 'one\ntwo\nthree\nfoor\n', 'plaintext');
        const dVal = new DocumentValidator(doc, { generateSuggestions: false }, {});
        await dVal.prepare();
        const r = dVal.checkDocument();
        expect(r).toEqual(expectedIssues);
        await dVal.updateDocumentText(doc.text + '# cspell:ignore foor\n');
        expect(dVal.checkDocument()).toEqual([]);
    });

    function ws(ex: Partial<WordSuggestion>): Partial<WordSuggestion> {
        return ex;
    }

    test.each`
        sug                                                                   | expected
        ${ws({ word: 'a' })}                                                  | ${{ word: 'a' }}
        ${ws({ word: 'a', wordAdjustedToMatchCase: 'A' })}                    | ${{ word: 'a', wordAdjustedToMatchCase: 'A' }}
        ${ws({ word: 'a', isPreferred: undefined })}                          | ${{ word: 'a' }}
        ${ws({ word: 'a', isPreferred: false })}                              | ${{ word: 'a' }}
        ${ws({ word: 'a', isPreferred: true })}                               | ${{ word: 'a', isPreferred: true }}
        ${ws({ word: 'a', wordAdjustedToMatchCase: '', isPreferred: false })} | ${{ word: 'a' }}
        ${ws({ word: 'a', wordAdjustedToMatchCase: 'A', isPreferred: true })} | ${{ word: 'a', wordAdjustedToMatchCase: 'A', isPreferred: true }}
    `('sanitizeSuggestion $sug', ({ sug, expected }) => {
        expect(sanitizeSuggestion(sug)).toEqual(expected);
    });
});

describe('shouldCheckDocument', () => {
    test.each`
        file                            | options                           | settings                                  | expected
        ${'src/code.ts'}                | ${opts()}                         | ${s()}                                    | ${{ shouldCheck: true }}
        ${'src/code.ts'}                | ${opts({ noConfigSearch: true })} | ${s()}                                    | ${{ shouldCheck: true }}
        ${'src/code.ts'}                | ${opts()}                         | ${s({ noConfigSearch: true })}            | ${{ shouldCheck: true }}
        ${'src/code.ts'}                | ${opts()}                         | ${s({ loadDefaultConfiguration: false })} | ${{ shouldCheck: true }}
        ${'src/code.ts'}                | ${opts({ noConfigSearch: true })} | ${s({ loadDefaultConfiguration: false })} | ${{ shouldCheck: true }}
        ${'node_modules/mod/index.js'}  | ${opts()}                         | ${s()}                                    | ${{ shouldCheck: false, reason: 'Excluded by ignorePaths.' }}
        ${'node_modules/mod/index.js'}  | ${opts({ forceCheck: true })}     | ${s()}                                    | ${{ shouldCheck: true }}
        ${'src/code.ts'}                | ${opts()}                         | ${s({ enabled: false })}                  | ${{ shouldCheck: false, reason: 'Excluded by overrides or languageSettings.' }}
        ${'src/code.ts'}                | ${opts({ forceCheck: true })}     | ${s({ enabled: false })}                  | ${{ shouldCheck: true }}
        ${'node_modules/mod/index.js'}  | ${opts({ noConfigSearch: true })} | ${s()}                                    | ${{ shouldCheck: true }}
        ${'node_modules/mod/index.js'}  | ${opts()}                         | ${s({ noConfigSearch: true })}            | ${{ shouldCheck: true }}
        ${'node_modules/mod/index.js'}  | ${opts()}                         | ${s({ loadDefaultConfiguration: false })} | ${{ shouldCheck: false, reason: 'Excluded by ignorePaths.' }}
        ${'node_modules/mod/index.js'}  | ${opts({ noConfigSearch: true })} | ${s({ loadDefaultConfiguration: false })} | ${{ shouldCheck: true }}
        ${'node_modules/mod/index.jpg'} | ${opts()}                         | ${s({ loadDefaultConfiguration: false })} | ${{ shouldCheck: false, reason: 'Excluded by ignorePaths.' }}
        ${'node_modules/mod/index.jpg'} | ${opts()}                         | ${s({ loadDefaultConfiguration: true })}  | ${{ shouldCheck: false, reason: 'Excluded by ignorePaths.' }}
        ${'src/code.ts'}                | ${opts({ configFile: '_nf_' })}   | ${s()}                                    | ${{ errors: [oc({ message: sc('Failed to') })], shouldCheck: true }}
    `(
        'shouldCheckDocument file: $file options: $options settings: $settings',
        async ({ file, options, settings, expected }) => {
            const uri = toUri(pathToFileURL(file));
            const result = await shouldCheckDocument({ uri }, options, settings);
            expect(result.settings).toBeDefined();
            expect({ ...result, settings: undefined }).toEqual(oc({ errors: [], reason: undefined, ...expected }));
        },
    );

    test.each`
        desc                                         | stopConfigSearchAt                                             | expected
        ${'uses the config above without a stop'}    | ${undefined}                                                   | ${{ shouldCheck: false, reason: 'Excluded by ignorePaths.' }}
        ${'ignores the config above the stop'}       | ${[fixDirURL('stop-config-search/project')]}                   | ${{ shouldCheck: true }}
        ${'ignores the config in an exclusive stop'} | ${[{ url: fixDirURL('stop-config-search'), exclusive: true }]} | ${{ shouldCheck: true }}
    `('shouldCheckDocument $desc', async ({ stopConfigSearchAt, expected }) => {
        const uri = toUri(pathToFileURL(fix('stop-config-search/project/ignored.md')));
        const result = await shouldCheckDocument({ uri }, { stopConfigSearchAt }, s());
        expect({ ...result, settings: undefined }).toEqual(oc({ errors: [], reason: undefined, ...expected }));
    });
});

describe('docValidator trace', () => {
    test('trace word', async () => {
        const text = '/** This is some code */';
        const doc = td(__filename, text);
        const dVal = new DocumentValidator(doc, {}, {});
        await dVal.prepare();
        expect(dVal.traceWord('Code')).toEqual(ac([oc({ dictName: 'en_us', foundWord: 'code' })]));
    });
});

describe('docValidator suggestions', () => {
    test('suggestions', async () => {
        const doc = td(__filename, sampleCode());
        const dVal = new DocumentValidator(doc, { generateSuggestions: true, numSuggestions: 8 }, {});
        await dVal.prepare();
        const issues = dVal.checkDocument();
        expect(issues).toHaveLength(1);
        expect(issues[0].suggestionsEx).toMatchSnapshot();
    });
});

function sampleCode() {
    // cspell:ignore Orangges
    const text = /* ts */ `
export function remainingOrangges(count: number): number {
    return count % 42;
}
`;
    return text;
}

function extractRawText(text: string, issues: ValidationIssue[]): string[] {
    return issues.map((issue) => {
        const start = issue.offset;
        const end = start + (issue.length ?? issue.text.length);
        return text.slice(start, end);
    });
}

function td(uri: string, content: string, languageId?: string, locale?: string, version = 1): TextDocument {
    return createTextDocument({ uri, content, languageId, locale, version });
}

async function _loadDoc(filename: string): Promise<TextDocument> {
    const content = await fs.readFile(filename, 'utf8');

    return createTextDocument({ uri: filename, content });
}

function loadDoc(filename: string) {
    return docCache.get(filename);
}

/**
 * Resolve the path to the fixtures directory for this package.
 * @param fixtureFile - the path to the fixture file, relative to the `docValidator` test fixtures directory.
 */
function fixDir(...fixtureFile: string[]): string {
    return path.resolve(fixturesDir, ...fixtureFile);
}

/**
 * Resolve the path to the fixtures directory for the docValidator tests.
 * @param fixtureFile - the path to the fixture file, relative to the `docValidator` test fixtures directory.
 */
function fix(...fixtureFile: string[]): string {
    return fixDir('docValidator', ...fixtureFile);
}

function fixDirURL(...fixtureFile: string[]): URL {
    return pathToFileURL(fix(...fixtureFile) + path.sep);
}

function fixSubs(...fixtureFile: string[]): string {
    return fixDir('features/substitutions', ...fixtureFile);
}

function tFix(...fixtureFile: string[]): string {
    return path.resolve(pathRepoTestFixtures, ...fixtureFile);
}

function fixDict(...fixtureFile: string[]): string {
    return fixDir('dictionaries', ...fixtureFile);
}

function opts(...options: DocumentValidatorOptions[]): DocumentValidatorOptions {
    return merge({}, ...options);
}

function s(...settings: CSpellUserSettings[]): CSpellUserSettings {
    return merge({}, ...settings);
}

function merge<T extends object>(first: T, ...rest: T[]): T {
    if (!rest.length) return first;
    return { ...first, ...merge(rest[0], ...rest.slice(1)) };
}
