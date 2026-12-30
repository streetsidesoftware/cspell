import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { calcCacheFingerprint } from './cacheFingerprint.js';

describe('calcCacheFingerprint', () => {
    test.each`
        options                                                 | expected
        ${{}}                                                   | ${undefined}
        ${{ languageId: '', locale: '' }}                       | ${undefined}
        ${{ languageId: 'markdown' }}                           | ${'{"languageId":"markdown"}'}
        ${{ locale: 'fr' }}                                     | ${'{"locale":"fr"}'}
        ${{ report: 'flagged' }}                                | ${'{"report":"flagged"}'}
        ${{ showSuggestions: false }}                           | ${undefined}
        ${{ showSuggestions: true }}                            | ${'{"showSuggestions":true}'}
        ${{ validateDirectives: false }}                        | ${'{"validateDirectives":false}'}
        ${{ validateDirectives: true }}                         | ${'{"validateDirectives":true}'}
        ${{ validateDirectives: true, languageId: 'markdown' }} | ${'{"languageId":"markdown","validateDirectives":true}'}
        ${{ stopConfigSearchAt: [] }}                           | ${undefined}
        ${{ stopConfigSearchAt: stops('.') }}                   | ${'{"stopConfigSearchAt":["."]}'}
        ${{ stopConfigSearchAt: stops('src', '..') }}           | ${'{"stopConfigSearchAt":["..","src"]}'}
        ${{ stopConfigSearchAt: stops('src/a/b') }}             | ${'{"stopConfigSearchAt":["src/a/b"]}'}
        ${{ configSearch: true }}                               | ${undefined}
        ${{ configSearch: false }}                              | ${'{"configSearch":false}'}
        ${{ defaultConfiguration: true }}                       | ${undefined}
        ${{ defaultConfiguration: false }}                      | ${'{"defaultConfiguration":false}'}
        ${{ legacyGlobBehavior: true }}                         | ${'{"legacyGlobBehavior":true}'}
        ${{ legacyGlobBehavior: false }}                        | ${'{"legacyGlobBehavior":false}'}
        ${{ envSubstitution: true }}                            | ${undefined}
        ${{ envSubstitution: false }}                           | ${'{"envSubstitution":false}'}
        ${{ trustLevel: 'full' }}                               | ${undefined}
        ${{ trustLevel: 'low' }}                                | ${'{"trustLevel":"low"}'}
        ${{ trustLevel: 'zero' }}                               | ${'{"trustLevel":"zero"}'}
        ${{ dictionary: [] }}                                   | ${undefined}
        ${{ dictionary: ['a', '!b'] }}                          | ${'{"dictionary":["a","!b"]}'}
        ${{ disableDictionary: [] }}                            | ${undefined}
        ${{ disableDictionary: ['a'] }}                         | ${'{"disableDictionary":["a"]}'}
        ${{ forceCheck: false }}                                | ${undefined}
        ${{ forceCheck: true }}                                 | ${'{"forceCheck":true}'}
        ${{ maxFileSize: '' }}                                  | ${undefined}
        ${{ maxFileSize: '1MB' }}                               | ${'{"maxFileSize":"1MB"}'}
    `('calcCacheFingerprint $options', ({ options, expected }) => {
        expect(calcCacheFingerprint(options, process.cwd())).toBe(expected);
    });

    test.each`
        config                        | expected
        ${'cspell.custom.json'}       | ${'{"config":["cspell.custom.json"]}'}
        ${'packages/foo/cspell.json'} | ${'{"config":["packages/foo/cspell.json"]}'}
        ${'../cspell.json'}           | ${'{"config":["../cspell.json"]}'}
    `('names the config relative to the root: $config', ({ config, expected }) => {
        const root = process.cwd();
        const configUrls = [pathToFileURL(path.resolve(root, config))];
        expect(calcCacheFingerprint({ configUrls }, root)).toBe(expected);
    });

    test('keeps the URL of a config that is not a file', () => {
        const configUrls = [new URL('https://example.com/cspell.json')];
        expect(calcCacheFingerprint({ configUrls }, process.cwd())).toBe(
            '{"config":["https://example.com/cspell.json"]}',
        );
    });

    test('keeps the order of several configs', () => {
        const root = process.cwd();
        const configUrls = ['cspell.json', 'ci/cspell.json'].map((file) => pathToFileURL(path.resolve(root, file)));
        expect(calcCacheFingerprint({ configUrls }, root)).toBe('{"config":["cspell.json","ci/cspell.json"]}');
        expect(calcCacheFingerprint({ configUrls: [...configUrls].reverse() }, root)).toBe(
            '{"config":["ci/cspell.json","cspell.json"]}',
        );
    });
});

function stops(...folders: string[]): URL[] {
    return folders.map((folder) => pathToFileURL(path.resolve(folder) + path.sep));
}
