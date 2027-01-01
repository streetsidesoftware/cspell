import { describe, expect, test } from 'vitest';

import { segmentGraphemes } from './graphemes.js';

describe('Validate Intl.Segmenter assumptions', () => {
    test.each`
        text                                         | comment
        ${'e\u0301\u0323'}                           | ${'marks'}
        ${'\u2764\uFE0F'}                            | ${'variation selector'}
        ${'\u845B\u{E0100}'}                         | ${'supplementary variation selector'}
        ${'\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'} | ${'joiners'}
        ${'\u2764\uFE0F\u200D\u{1F525}'}             | ${'variation selector and joiner'}
        ${'\u{1F1F3}\u{1F1F1}'}                      | ${'flag'}
    `('keeps together: $comment', ({ text }) => {
        const segments = segmentGraphemes(`a${text}b`);
        expect([...segments].map((s) => s.segment)).toEqual(['a', text, 'b']);
        // Any offset inside the character finds all of it.
        expect(segments.containing(text.length)).toEqual(expect.objectContaining({ segment: text, index: 1 }));
    });

    test.each([-1, 3])('finds nothing outside the text: %i', (offset) => {
        expect(segmentGraphemes('abc').containing(offset)).toBeUndefined();
    });
});
