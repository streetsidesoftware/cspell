import type { TextDocumentOffset, TextOffset } from '@cspell/cspell-types';

import { fitAfter, fitBefore } from './ansi.js';
import { segmentGraphemes } from './graphemes.js';

export function extractContext(
    tdo: Pick<TextDocumentOffset, 'line' | 'offset' | 'text'>,
    contextRange: number,
): TextOffset {
    const { line, offset, text } = tdo;

    const start = offset - line.offset;
    const context = lineContext(line.text, start, start + text.length, contextRange);
    context.offset += line.offset;
    return context;
}

/**
 * Get the text around part of a line.
 *
 * Each side shows `contextRange` characters, counted by their width, and up to half as many letters more to finish a word.
 */
export function lineContext(lineText: string, start: number, end: number, contextRange: number): TextOffset {
    const graphemes = segmentGraphemes(lineText);
    const left = findLeft(lineText, graphemes, start, contextRange);
    const right = findRight(lineText, graphemes, end, contextRange);

    const t0 = lineText.slice(left, right);
    const tLeft = t0.trimStart();
    return {
        text: tLeft.trimEnd(),
        offset: Math.min(left + t0.length - tLeft.length, start),
    };
}

const startsWithLetter = /^\p{L}/u;

function findLeft(line: string, graphemes: Intl.Segments, start: number, range: number): number {
    let left = fitBefore(line, graphemes, start, range);

    for (let n = range / 2; n > 0; n--) {
        const prev = graphemes.containing(left - 1);
        if (!prev || !startsWithLetter.test(prev.segment)) break;
        left = prev.index;
    }

    return left;
}

function findRight(line: string, graphemes: Intl.Segments, end: number, range: number): number {
    let right = fitAfter(line, graphemes, end, range);

    for (let n = range / 2; n > 0; n--) {
        const next = graphemes.containing(right);
        if (!next || !startsWithLetter.test(next.segment)) break;
        right = next.index + next.segment.length;
    }

    return right;
}
