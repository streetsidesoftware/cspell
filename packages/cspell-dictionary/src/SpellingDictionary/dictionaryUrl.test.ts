import { fileURLToPath } from 'node:url';

import { createTrieRootFromList, serializeTrie } from 'cspell-trie-lib';
import { describe, expect, test } from 'vitest';

import { createInlineSpellingDictionary } from './createInlineSpellingDictionary.js';
import { createFailedToLoadDictionary, createSpellingDictionary } from './createSpellingDictionary.js';
import { createFlagWordsDictionary, createFlagWordsDictionaryFromTrieFile } from './FlagWordsDictionary.js';
import { createIgnoreWordsDictionary } from './IgnoreWordsDictionary.js';
import type { DictionaryDefinitionInline, SpellingDictionary } from './SpellingDictionary.js';
import type { SpellingDictionaryCollection } from './SpellingDictionaryCollection.js';
import { createCollection } from './SpellingDictionaryCollection.js';
import { createSpellingDictionaryFromTrieFile } from './SpellingDictionaryFromTrie.js';
import { createSuggestDictionary, createSuggestDictionaryFromTrieFile } from './SuggestDictionary.js';
import { createTyposDictionary } from './TyposDictionary.js';

const urlDictionary = new URL('https://example.com/dictionaries/words.txt');
const urlLocalDictionary = new URL('dictionaries/words.txt', import.meta.url);

type CreateDictionary = (source: string | URL) => SpellingDictionary;

// Each call builds a new word list: the factories cache by word list.
const factories: [string, CreateDictionary][] = [
    ['createSpellingDictionary', (source) => createSpellingDictionary(['one', 'two'], 'words', source)],
    [
        'createSpellingDictionaryFromTrieFile',
        (source) => createSpellingDictionaryFromTrieFile(trieData(['one', 'two']), 'trie', source, {}),
    ],
    ['createFlagWordsDictionary typos', (source) => createFlagWordsDictionary(['bad'], 'flag', source)],
    ['createFlagWordsDictionary trie', (source) => createFlagWordsDictionary(['bad*'], 'flag', source)],
    [
        'createFlagWordsDictionaryFromTrieFile',
        (source) => createFlagWordsDictionaryFromTrieFile(trieData(['bad']), 'flag-trie', source),
    ],
    ['createTyposDictionary', (source) => createTyposDictionary(['bad:good'], 'typos', source)],
    ['createSuggestDictionary', (source) => createSuggestDictionary(['bad:good'], 'suggest', source)],
    [
        'createSuggestDictionaryFromTrieFile',
        (source) => createSuggestDictionaryFromTrieFile(trieData(['bad:good']), 'suggest-trie', source),
    ],
    ['createIgnoreWordsDictionary', (source) => createIgnoreWordsDictionary(['ignore'], 'ignore', source)],
    ['createIgnoreWordsDictionary special', (source) => createIgnoreWordsDictionary(['ignore*'], 'ignore', source)],
    ['createInlineSpellingDictionary', (source) => createInlineSpellingDictionary(inlineDefinition(), source)],
    ['createCollection', (source) => createCollection([], 'collection', source)],
];

describe('dictionary url', () => {
    test.each(factories)('%s keeps a URL source', (_name, create) => {
        const d = create(urlDictionary);
        expect(d.source).toBe(urlDictionary.href);
        expect(d.url).toBeInstanceOf(URL);
        expect(d.url?.href).toBe(urlDictionary.href);
    });

    test.each(factories)('%s keeps a text source without a URL', (_name, create) => {
        const d = create('Directive List');
        expect(d.source).toBe('Directive List');
        expect(d.url).toBeUndefined();
    });

    test('createInlineSpellingDictionary gives the URL to each of its dictionaries', () => {
        const d = createInlineSpellingDictionary(inlineDefinition(), urlDictionary) as SpellingDictionaryCollection;
        expect(d.dictionaries).toHaveLength(4);
        for (const dict of d.dictionaries) {
            expect(dict.url?.href).toBe(urlDictionary.href);
        }
    });

    test('createCollection without a source names its dictionaries', () => {
        const words = createSpellingDictionary(['one'], 'words', urlDictionary);
        const d = createCollection([words], 'collection');
        expect(d.source).toBe('words');
        expect(d.url).toBeUndefined();
    });

    test('createSpellingDictionary does not share a cached dictionary between a URL and its href', () => {
        const words = ['cache', 'split'];
        const fromUrl = createSpellingDictionary(words, 'cache-split', urlDictionary);
        const fromHref = createSpellingDictionary(words, 'cache-split', urlDictionary.href);
        expect(fromHref).not.toBe(fromUrl);
        expect(fromUrl.url?.href).toBe(urlDictionary.href);
        expect(fromHref.url).toBeUndefined();
    });

    test('createSpellingDictionary shares a cached dictionary between equal URLs', () => {
        const words = ['cache', 'hit'];
        const first = createSpellingDictionary(words, 'cache-hit', new URL(urlDictionary.href));
        const second = createSpellingDictionary(words, 'cache-hit', new URL(urlDictionary.href));
        expect(second).toBe(first);
    });

    test('createSpellingDictionary does not share a cached dictionary between different URLs', () => {
        const words = ['cache', 'miss'];
        const first = createSpellingDictionary(words, 'cache-miss', urlDictionary);
        const second = createSpellingDictionary(words, 'cache-miss', urlLocalDictionary);
        expect(second).not.toBe(first);
        expect(second.url?.href).toBe(urlLocalDictionary.href);
    });

    test('createFailedToLoadDictionary keeps a file URL and shows its path', () => {
        const d = createFailedToLoadDictionary('failed', urlLocalDictionary, new Error('not found'));
        expect(d.source).toBe(fileURLToPath(urlLocalDictionary));
        expect(d.url).toBe(urlLocalDictionary);
    });

    test('createFailedToLoadDictionary shows a file URL with a host as its text', () => {
        const url = new URL('file://server/share/words.txt');
        const d = createFailedToLoadDictionary('failed', url, new Error('not found'));
        expect(d.source).toBe(url.href);
        expect(d.url).toBe(url);
    });

    test('createFailedToLoadDictionary keeps a remote URL', () => {
        const d = createFailedToLoadDictionary('failed', urlDictionary, new Error('not found'));
        expect(d.source).toBe(urlDictionary.href);
        expect(d.url).toBe(urlDictionary);
    });

    test('createFailedToLoadDictionary has no URL for a text source', () => {
        const d = createFailedToLoadDictionary('failed', './missing.txt', new Error('not found'));
        expect(d.source).toBe('./missing.txt');
        expect(d.url).toBeUndefined();
    });

    test('createFailedToLoadDictionary has no URL for an object that only looks like a URL', () => {
        const urlLike = { toString: () => urlLocalDictionary.href } as unknown as URL;
        const d = createFailedToLoadDictionary('failed', urlLike, new Error('not found'));
        expect(d.source).toBe(fileURLToPath(urlLocalDictionary));
        expect(d.url).toBeUndefined();
    });
});

function trieData(words: string[]): string {
    return [...serializeTrie(createTrieRootFromList(words))].join('\n');
}

function inlineDefinition(): DictionaryDefinitionInline {
    return {
        name: 'inline',
        words: ['one'],
        flagWords: ['bad'],
        ignoreWords: ['ignore'],
        suggestWords: ['bad:good'],
    };
}
