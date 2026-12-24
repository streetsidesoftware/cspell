const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * Split text into the characters a reader sees.
 *
 * Marks, variation selectors, and joiners stay with the character they belong to, so text cut between two segments
 * displays the way it did before the cut.
 */
export function segmentGraphemes(text: string): Intl.Segments {
    return segmenter.segment(text);
}
