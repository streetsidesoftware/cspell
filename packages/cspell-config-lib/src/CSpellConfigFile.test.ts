import type { CSpellSettings } from '@cspell/cspell-types';
import { parse, stringify } from 'comment-json';
import { describe, expect, test } from 'vitest';

import { __testing__, ImplCSpellConfigFile } from './CSpellConfigFile.js';

const { addUniqueWordsToListAndSort } = __testing__;

describe('CSpellConfigFile', () => {
    const listWithComments = '["one", // comment after\n "two",\n // comment before three\n "three"\n]';
    const listWithCommentsSorted = toStr(
        parse('["one", // comment after\n // comment before three\n "three",\n "two"]'),
    );
    const listWithCommentsAddTen = toStr(
        parse('["one", // comment after\n "ten", \n // comment before three\n "three",\n "two"]'),
    );

    test.each`
        list                | toAdd      | expected
        ${[]}               | ${[]}      | ${[]}
        ${listWithComments} | ${[]}      | ${listWithCommentsSorted}
        ${listWithComments} | ${['ten']} | ${listWithCommentsAddTen}
        ${listWithComments} | ${['two']} | ${listWithCommentsSorted}
    `('addUniqueWordsToListAndSort $list, $toAdd', ({ list, toAdd, expected }) => {
        list = typeof list === 'string' ? parse(list) : list;
        expected = typeof expected !== 'string' ? toStr(expected) : expected;
        addUniqueWordsToListAndSort(list, toAdd);
        expect(toStr(list)).toBe(expected);
    });

    test('ImplCSpellConfigFile readonly', () => {
        const cfg = new Cfg(new URL('file:///cspell.json'), { readonly: true });
        expect(() => cfg.addWords(['one'])).toThrowError('Config file is readonly: file:///cspell.json');
    });

    test('ImplCSpellConfigFile readonly names a URL without its user name, password, query or fragment', () => {
        const cfg = new Cfg(new URL('https://user:token@example.invalid/cspell.json?key=abc#part'), { readonly: true });
        expect(() => cfg.addWords(['one'])).toThrowError(
            new Error('Config file is readonly: https://example.invalid/cspell.json'),
        );
    });
});

function toStr(obj: unknown): string {
    return stringify(obj, null, 2);
}

class Cfg extends ImplCSpellConfigFile {
    constructor(url: URL, settings: CSpellSettings = {}) {
        super(url, settings);
    }
}
