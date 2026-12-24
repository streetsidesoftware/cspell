import { describe, expect, test } from 'vitest';

import { lineContext } from './extractContext.js';

describe('extractContext', () => {
    test.each`
        text                                          | subStr      | contextRange | expected
        ${'Hello World!'}                             | ${'Hello'}  | ${5}         | ${{ text: 'Hello World', offset: 0 }}
        ${'Hello World!'}                             | ${'World'}  | ${2}         | ${{ text: 'lo World!', offset: 3 }}
        ${'Some longer text'}                         | ${'Some l'} | ${5}         | ${{ text: 'Some longer', offset: 0 }}
        ${'☀️☀️☀️☀️☀️☀️Some longer text'}             | ${'Some'}   | ${3}         | ${{ text: '☀️☀️☀️Some long', offset: 6 }}
        ${'☀️☀️☀️☀️☀️☀️Some☀️☀️☀️☀️☀️☀️ longer text'} | ${'Some'}   | ${3}         | ${{ text: '☀️☀️☀️Some☀️☀️☀️', offset: 6 }}
        ${'😀😀😀😀😀😀Some😀😀😀😀😀😀 longer text'} | ${'Some'}   | ${3}         | ${{ text: '😀😀😀Some😀😀😀', offset: 6 }}
    `('lineContext $text, $start, $end, $contextRange', ({ text, subStr, contextRange, expected }) => {
        const start = text.indexOf(subStr);
        const end = start + subStr.length;
        const result = lineContext(text, start, end, contextRange);
        expect(result).toEqual(expected);
    });

    // Marks, variation selectors, and joiners stay with the character they belong to.
    test.each`
        char                                         | contextRange | left                                          | right                                         | comment
        ${'\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'} | ${1}         | ${'\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'}  | ${'\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'}  | ${'family'}
        ${'\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'} | ${2}         | ${'.\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'} | ${'\u{1F468}\u200D\u{1F469}\u200D\u{1F467}.'} | ${'family'}
        ${'\u{1F469}\u{1F3FD}\u200D\u{1F4BB}'}       | ${1}         | ${'\u{1F469}\u{1F3FD}\u200D\u{1F4BB}'}        | ${'\u{1F469}\u{1F3FD}\u200D\u{1F4BB}'}        | ${'skin tone'}
        ${'\u2764\uFE0F\u200D\u{1F525}'}             | ${1}         | ${'\u2764\uFE0F\u200D\u{1F525}'}              | ${'\u2764\uFE0F\u200D\u{1F525}'}              | ${'heart on fire'}
        ${'\u2764\uFE0E'}                            | ${1}         | ${'\u2764\uFE0E'}                             | ${'\u2764\uFE0E'}                             | ${'text variation selector'}
        ${'\u845B\u{E0100}'}                         | ${1}         | ${'\u845B\u{E0100}'}                          | ${'\u845B\u{E0100}'}                          | ${'supplementary variation selector'}
        ${'-\u0301\u0323'}                           | ${1}         | ${'-\u0301\u0323'}                            | ${'-\u0301\u0323'}                            | ${'two marks'}
        ${'\u{1F1F3}\u{1F1F1}'}                      | ${2}         | ${'\u{1F1F3}\u{1F1F1}'}                       | ${'\u{1F1F3}\u{1F1F1}'}                       | ${'flag'}
        ${'\u{1F1F3}\u{1F1F1}'}                      | ${1}         | ${''}                                         | ${''}                                         | ${'flag, too wide'}
    `('lineContext keeps characters whole: $comment, $contextRange', ({ char, contextRange, left, right }) => {
        const word = '=word=';
        const before = '..' + char;
        expect(lineContext(before + word, before.length, before.length + word.length, contextRange)).toEqual({
            text: left + word,
            offset: before.length - left.length,
        });
        expect(lineContext(word + char + '..', 0, word.length, contextRange)).toEqual({
            text: word + right,
            offset: 0,
        });
    });

    test.each`
        text                       | start | end  | contextRange | expected                | comment
        ${'one e\u0301\u0323t.'}   | ${0}  | ${3} | ${1}         | ${'one e\u0301\u0323'}  | ${'finish the word, two marks'}
        ${'one te\u0301\u0323t.'}  | ${0}  | ${3} | ${2}         | ${'one te\u0301\u0323'} | ${'finish the word, two marks'}
        ${'ae\u0301\u0323t one'}   | ${6}  | ${9} | ${2}         | ${'e\u0301\u0323t one'} | ${'finish the word, two marks'}
        ${'cafe\u0301\u0323 one'}  | ${0}  | ${5} | ${1}         | ${'cafe\u0301\u0323 o'} | ${'the issue ends before a mark'}
        ${'ab =word= cd\u001B[0m'} | ${3}  | ${9} | ${3}         | ${'ab =word= cd'}       | ${'nothing invisible after the last character that fits'}
        ${'-\u001B-=word='}        | ${3}  | ${9} | ${1}         | ${'-=word='}            | ${'nothing invisible before the first character that fits'}
    `('lineContext $comment $text', ({ text, start, end, contextRange, expected }) => {
        expect(lineContext(text, start, end, contextRange).text).toBe(expected);
    });
});
