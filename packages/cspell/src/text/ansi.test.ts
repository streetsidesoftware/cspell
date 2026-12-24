import { describe, expect, test } from 'vitest';

import { ansiWidth, pruneAnsiTextEnd, pruneAnsiTextStart, pruneTextEnd, pruneTextStart, width } from './ansi.js';

describe('Validate Pad', () => {
    test.each`
        text                                            | expected
        ${''}                                           | ${0}
        ${'hello'}                                      | ${5}
        ${'résumé'}                                     | ${6}
        ${'résumé'.normalize('NFD')}                    | ${6}
        ${'a'}                                          | ${1}
        ${'\u0009a'}                                    | ${2}
        ${'😀'}                                         | ${1}
        ${'😀 😀'}                                      | ${3}
        ${'\u{1F468}\u200D\u{1F469}'}                   | ${1}
        ${'\u2764\uFE0F\u200D\u{1F525}'}                | ${1}
        ${'\u{1F44D}\u{1F3FD}'}                         | ${1}
        ${'\u{1F469}\u{1F3FD}\u200D\u{1F4BB}'}          | ${1}
        ${'\u{1F468}\u{1F3FD}\u200D\u{1F469}\u{1F3FD}'} | ${1}
        ${'\u{1F3FD}'}                                  | ${1}
        ${'\u{1F1F3}\u{1F1F1}'}                         | ${2}
    `('width $text', ({ text, expected }) => {
        expect(width(text)).toBe(expected);
    });

    test.each`
        text       | tabWidth | expected
        ${'\t\t'}  | ${0}     | ${0}
        ${'\t \t'} | ${0}     | ${1}
        ${'\t \t'} | ${1}     | ${3}
    `('width $text $tabWidth', ({ text, tabWidth, expected }) => {
        expect(width(text, tabWidth)).toBe(expected);
    });

    const aAccent = 'ä'.normalize('NFD');
    const eAccent = 'é'.normalize('NFD');
    const aeAccent = 'äé'.normalize('NFD');

    test.each`
        text                         | width | expected
        ${''}                        | ${0}  | ${''}
        ${'hello'}                   | ${0}  | ${'hello'}
        ${'hello'}                   | ${-1} | ${'hello'}
        ${'résumé'}                  | ${6}  | ${'résumé'}
        ${'résumé'.normalize('NFD')} | ${6}  | ${'résumé'.normalize('NFD')}
        ${'résumé'.normalize('NFD')} | ${4}  | ${'rés…'.normalize('NFD')}
        ${eAccent.repeat(5)}         | ${5}  | ${eAccent.repeat(5)}
        ${eAccent.repeat(5)}         | ${7}  | ${eAccent.repeat(5)}
        ${eAccent.repeat(5)}         | ${3}  | ${eAccent.repeat(2) + '…'}
        ${aeAccent.repeat(6)}        | ${3}  | ${aeAccent.repeat(1) + '…'}
        ${aeAccent.repeat(6)}        | ${11} | ${aeAccent.repeat(5) + '…'}
        ${aeAccent.repeat(6)}        | ${10} | ${aeAccent.repeat(4) + aAccent + '…'}
        ${aeAccent.repeat(6)}        | ${6}  | ${aeAccent.repeat(2) + aAccent + '…'}
    `('pruneEnd $text $width', ({ text, width, expected }) => {
        expect(pruneTextEnd(text, width)).toBe(expected);
    });

    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    const fire = '\u2764\uFE0F\u200D\u{1F525}';
    const flag = '\u{1F1F3}\u{1F1F1}';

    test.each`
        text                | width | end                       | start
        ${family.repeat(3)} | ${3}  | ${family.repeat(3)}       | ${family.repeat(3)}
        ${family.repeat(4)} | ${3}  | ${family.repeat(2) + '…'} | ${'…' + family.repeat(2)}
        ${fire.repeat(4)}   | ${2}  | ${fire + '…'}             | ${'…' + fire}
        ${'a' + flag + 'b'} | ${3}  | ${'a…'}                   | ${'…b'}
        ${flag.repeat(3)}   | ${5}  | ${flag.repeat(2) + '…'}   | ${'…' + flag.repeat(2)}
        ${flag.repeat(2)}   | ${3}  | ${flag + '…'}             | ${'…' + flag}
    `('prune keeps characters whole $text $width', ({ text, width, end, start }) => {
        expect(pruneTextEnd(text, width)).toBe(end);
        expect(pruneTextStart(text, width)).toBe(start);
    });

    // cspell:ignore sumé
    test.each`
        text                         | width | expected
        ${''}                        | ${0}  | ${''}
        ${'hello'}                   | ${0}  | ${'hello'}
        ${'hello'}                   | ${-1} | ${'hello'}
        ${'hello'}                   | ${3}  | ${'…lo'}
        ${'résumé'}                  | ${6}  | ${'résumé'}
        ${'résumé'.normalize('NFD')} | ${6}  | ${'résumé'.normalize('NFD')}
        ${'résumé'.normalize('NFD')} | ${4}  | ${'…umé'.normalize('NFD')}
        ${'résumé'.normalize('NFD')} | ${5}  | ${'…sumé'.normalize('NFD')}
        ${eAccent.repeat(5)}         | ${5}  | ${eAccent.repeat(5)}
        ${eAccent.repeat(5)}         | ${7}  | ${eAccent.repeat(5)}
        ${eAccent.repeat(5)}         | ${3}  | ${'…' + eAccent.repeat(2)}
        ${aeAccent.repeat(6)}        | ${11} | ${'…' + aeAccent.repeat(5)}
        ${aeAccent.repeat(6)}        | ${10} | ${'…' + eAccent + aeAccent.repeat(4)}
        ${aeAccent.repeat(6)}        | ${6}  | ${'…' + eAccent + aeAccent.repeat(2)}
    `('pruneStart $text $width', ({ text, width, expected }) => {
        expect(pruneTextStart(text, width)).toBe(expected);
    });

    // cspell:ignore bcde cdef
    test.each`
        text                              | width | expected
        ${red('abcdef')}                  | ${6}  | ${red('abcdef')}
        ${red('abcdef')}                  | ${5}  | ${red('abc…')}
        ${red('abcd') + 'e'}              | ${5}  | ${red('abcd') + 'e'}
        ${red('abc') + 'def'}             | ${5}  | ${red('abc') + '…'}
        ${red('abcd') + 'ef'}             | ${5}  | ${red('abcd') + '…'}
        ${red('abc') + 'd' + red('ef')}   | ${5}  | ${red('abc') + 'd' + red('…')}
        ${red('abcd') + 'e' + red('f')}   | ${5}  | ${red('abcd') + '…' + red('')}
        ${red('ab') + 'cdef' + red('gh')} | ${5}  | ${red('ab') + 'c…' + red('')}
        ${red('ab') + 'c'}                | ${1}  | ${red('…')}
    `('pruneAnsiTextEnd $text $width', ({ text, width, expected }) => {
        const result = pruneAnsiTextEnd(text, width);
        expect(result).toBe(expected);
        expect(ansiWidth(result)).toBeLessThanOrEqual(width);
    });

    test.each`
        text                              | width | expected
        ${red('abcdef')}                  | ${6}  | ${red('abcdef')}
        ${red('abcdef')}                  | ${5}  | ${red('…def')}
        ${'a' + red('bcde')}              | ${5}  | ${'a' + red('bcde')}
        ${'abc' + red('def')}             | ${5}  | ${'…' + red('def')}
        ${'ab' + red('cdef')}             | ${5}  | ${'…' + red('cdef')}
        ${red('ab') + 'c' + red('def')}   | ${5}  | ${red('…') + 'c' + red('def')}
        ${red('a') + 'b' + red('cdef')}   | ${5}  | ${red('') + '…' + red('cdef')}
        ${red('ab') + 'cdef' + red('gh')} | ${5}  | ${red('') + '…f' + red('gh')}
        ${'a' + red('bc')}                | ${1}  | ${red('…')}
    `('pruneAnsiTextStart $text $width', ({ text, width, expected }) => {
        const result = pruneAnsiTextStart(text, width);
        expect(result).toBe(expected);
        expect(ansiWidth(result)).toBeLessThanOrEqual(width);
    });
});

function red(s: string): string {
    return `\u001B[31m${s}\u001B[39m`;
}
