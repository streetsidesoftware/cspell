import assert from 'node:assert';

import { describe, expect, test } from 'vitest';

import { readTrieBlobFromConfig } from '../../test/dictionaries.test.helper.ts';
import { hexDump } from '../binary/index.ts';
import { validateTrie } from '../TrieNode/trie-util.ts';
import { buildTrieNodeTrieFromWords } from '../TrieNode/TrieNodeBuilder.ts';
import { createTrieBlob, createTrieBlobFromTrieRoot } from './createTrieBlob.ts';
import { TrieBlob } from './TrieBlob.ts';
import { TrieBlobBuilder } from './TrieBlobBuilder.ts';
import { NodeChildIndexRefShift, NodeHeaderNumChildrenMask, NodeMaskCharByte } from './TrieBlobFormat.ts';

const enUS = await readTrieBlobFromConfig('@cspell/dict-en_us/cspell-ext.json');

describe('TrieBlob', () => {
    const sampleWords = [
        'one',
        'two',
        'three',
        'four',
        'walk',
        'walking',
        'walks',
        'wall',
        'walls',
        'walled',
        '😀😎',
    ].sort();

    test('Constructor', () => {
        const tb = createTrieBlob(['one', 'two']);
        expect(tb).toBeDefined();
    });

    test('has', () => {
        const tb = createTrieBlob(['one', 'two']);
        expect(tb.has('one')).toBe(true);
        expect(tb.has('zero')).toBe(false);
    });

    test('words', () => {
        const tb = createTrieBlob(sampleWords);
        expect([...tb.words()]).toEqual(sampleWords);
        tb.encodeBin();
    });

    test('encode/decode', () => {
        const tb = createTrieBlob(sampleWords);
        const bin = tb.encodeBin();
        const r = TrieBlob.decodeBin(bin);
        expect(r.toJSON()).toEqual(tb.toJSON());
        expect([...r.words()]).toEqual(sampleWords);
    });

    test('from Trie', () => {
        const trie = buildTrieNodeTrieFromWords(sampleWords);
        expect([...trie.words()]).toEqual(sampleWords);
        expect(sampleWords.some((w) => !trie.has(w))).toBe(false);
        expect(validateTrie(trie.root).isValid).toBe(true);
        const tb = createTrieBlobFromTrieRoot(trie.root);

        // console.error('%o', JSON.parse(JSON.stringify(ft)));
        expect([...tb.words()]).toEqual(sampleWords);
        expect(sampleWords.some((w) => !tb.has(w))).toBe(false);
    });

    test('test compounds and non-strict', () => {
        const words = getWordsForDictionary();
        const t = TrieBlobBuilder.fromWordList(words);
        expect(words.findIndex((word) => !t.has(word))).toBe(-1);
        expect([...t.words()].sort()).toEqual([...words].sort());

        expect(t.has('English')).toBe(true);
        expect(t.has('english')).toBe(false);
        expect(t.has('~english')).toBe(true);
        expect(t.hasForbiddenWords).toBe(false);
        expect(t.hasCompoundWords).toBe(true);
        expect(t.hasNonStrictWords).toBe(true);
    });

    test.each`
        prefix
        ${''}
        ${'wa'}
        ${'o'}
    `('walk with prefix $prefix', ({ prefix }) => {
        const words = [...new Set([...getWordsForDictionary(), ...sampleWords])].sort();
        const filtered = words.filter((w) => w.startsWith(prefix));
        const t = TrieBlobBuilder.fromWordList(words);
        expect([...t.words(prefix)]).toEqual(filtered);
    });
});

describe('TrieBlob ITrie support methods', () => {
    test('getChildrenFromRef not optimized', () => {
        const words = getWordsForDictionary();
        const firstChars = [...new Set(words.map((w) => [...w][0]))].sort();
        const t = TrieBlobBuilder.fromWordList(words);

        const rootRef = t.rootRef;
        const entries = t.getChildrenFromRef(rootRef);
        const keys = entries.map(([char]) => char);
        const children = new Map(entries);
        expect(children.has('🍎')).toBe(true);
        expect(keys).toEqual(firstChars);
    });

    test('getChildrenFromRef optimized', () => {
        const words = getWordsForDictionary();
        const firstChars = [...new Set(words.map((w) => [...w][0]))].sort();
        const t = TrieBlobBuilder.fromWordList(words, undefined, { useStringTable: true, optimize: true });

        const rootRef = t.rootRef;

        const entries = t.getChildrenFromRef(rootRef);
        const keys = entries.map(([char]) => char);
        const children = new Map(entries);
        expect(children.has('🍎')).toBe(true);
        expect(keys).toEqual(firstChars);
    });
});

describe('TrieBlob with a string table', () => {
    // Encode and decode it, since that is how a compiled dictionary is loaded.
    function build(words: string[]): TrieBlob {
        const tb = TrieBlobBuilder.fromWordList(words, undefined, { useStringTable: true, optimize: true });
        return TrieBlob.decodeBin(tb.encodeBin());
    }

    test.each`
        comment                                | words
        ${'a single word'}                     | ${['worktree']}
        ${'a single letter'}                   | ${['w']}
        ${'a word that starts a longer one'}   | ${['worktree', 'worktrees']}
        ${'words that share an ending'}        | ${['jumping', 'running', 'walking']}
        ${'words that share a start'}          | ${['workbench', 'workspace', 'worktree']}
        ${'multi-byte characters'}             | ${['café', 'cafés', '😀😎', '😀🍎🍌']}
        ${'forbidden and non-strict prefixes'} | ${['!worktree', '!worktrees', '~english', '~englishes']}
    `('find only the words: $comment', ({ words }: { words: string[] }) => {
        const tb = build(words);
        const root = tb.getRoot();
        const starts = new Set(words.flatMap((word) => [...word].map((_, i, chars) => chars.slice(0, i).join(''))));
        const candidates = [...new Set([...words, ...starts, ...words.map((w) => w + 'x')])];
        const wordSet = new Set(words);
        const expected = candidates.filter((text) => wordSet.has(text));

        expect([...tb.words()].sort()).toEqual([...words].sort());
        expect(candidates.filter((text) => tb.has(text))).toEqual(expected);
        expect(candidates.filter((text) => root.findExact?.(text))).toEqual(expected);
        expect(candidates.filter((text) => root.getNode?.(text)?.eow)).toEqual(expected);
    });

    test('continue from every position in a word', () => {
        const words = ['café', 'cafés', 'worktree', 'worktrees', '😀🍎🍌'];
        const tb = build(words);
        const root = tb.getRoot();

        for (const chars of words.map((word) => [...word])) {
            for (let i = 0; i <= chars.length; ++i) {
                const start = chars.slice(0, i).join('');
                const rest = chars.slice(i).join('');
                const matching = words.filter((word) => word.startsWith(start));
                const nextChars = new Set(matching.map((word) => [...word][i]).filter((c) => c));

                expect([...tb.words(start)], start).toEqual(matching);

                const node = root.getNode?.(start);
                assert(node, start);
                expect(node.findExact?.(rest), `${start}|${rest}`).toBe(true);
                expect(node.getNode?.(rest)?.eow, `${start}|${rest}`).toBe(true);
                expect(node.hasChildren(), start).toBe(nextChars.size > 0);
                expect(new Set(node.keys()), start).toEqual(nextChars);

                const resolved = root.resolveId(node.id);
                expect(resolved.eow, start).toBe(node.eow);
                expect(resolved.hasChildren(), start).toBe(node.hasChildren());
                expect([...resolved.keys()], start).toEqual([...node.keys()]);
            }
        }
    });

    test('forbidden words', () => {
        const tb = build(['!worktree', '!worktrees']);
        expect(tb.isForbiddenWord('worktree')).toBe(true);
        expect(tb.isForbiddenWord('worktrees')).toBe(true);
        expect(tb.isForbiddenWord('work')).toBe(false);
    });

    test('non-strict words', () => {
        const tb = build(['~english', '~englishes']);
        expect(tb.find('english', false)?.found).toBe('english');
        expect(tb.find('englishes', false)?.found).toBe('englishes');
        expect(tb.find('eng', false)?.found).toBe(false);
    });

    test('find every word in a large list, and nothing else', () => {
        const words = [...enUS.words()].filter((word) => /^[a-z]+$/.test(word));
        const tb = build(words);
        const expected = new Set(words);
        const starts = new Set(words.flatMap((word) => [word.slice(0, -1), word.slice(0, -2), word.slice(0, 3)]));

        expect(words.length).toBeGreaterThan(100_000);
        expect(words.filter((word) => !tb.has(word))).toEqual([]);
        expect([...starts].filter((text) => tb.has(text) && !expected.has(text))).toEqual([]);
    });
});

describe('TrieBlob encode/decode', () => {
    test('encode/decode', () => {
        const words = [...enUS.words()];
        const bin = enUS.encodeBin();
        const r = TrieBlob.decodeBin(bin);
        expect([...r.words()]).toEqual(words);
        expect(words.some((w) => !r.has(w))).toBe(false);
    });

    test('node count', () => {
        const n = countNodesMatching(enUS, 1, 0xff);
        const lengths = countNodeLengths(enUS);
        const refCounts = countNodeReferences(enUS);

        // A bit of analyze about the nodes.
        // We want to get an idea of the distribution of node sizes and references.

        // // How many nodes have only 1 child? Reducing the size of these nodes would help a lot. Approx 30%
        // console.log(
        //     `Total nodes: ${enUS.nodes.length}, Nodes with 1 child: ${n} (${((n / enUS.nodes.length) * 100).toFixed(2)}%)`,
        // );
        // console.log('Node lengths distribution: %o', lengths);
        // console.log('Top 100 node references: %o', new Map([...refCounts.entries()].slice(0, 100)));
        expect(n).toBeLessThan(enUS.nodes.length / 2);
        expect(lengths.size).toBeGreaterThan(10);
        expect(refCounts.size).toBeGreaterThan(100);
    });

    test('encode hexDump', () => {
        const words = ['apple', 'banana', 'grape', 'orange', 'strawberry'];
        const ft = TrieBlobBuilder.fromWordList(words);
        const bin = ft.encodeToBTrie();
        const r = TrieBlob.decodeBin(bin);
        expect([...r.words()]).toEqual(words);
        expect(hexDump(bin)).toMatchSnapshot();
    });

    test('encode optimize hexDump', () => {
        const words = ['apple', 'banana', 'grape', 'orange', 'strawberry'];
        const tb = TrieBlobBuilder.fromWordList(words, undefined, { useStringTable: true, optimize: true });
        const bin = tb.encodeToBTrie();
        const r = TrieBlob.decodeBin(bin);
        expect([...r.words()]).toEqual(words);
        expect(hexDump(bin)).toMatchSnapshot();
    });

    test('#findNode magic numbers', () => {
        // Verify that the magic numbers used in #findNode are correct.
        expect(NodeHeaderNumChildrenMask, 'TrieBlob.NodeMaskNumChildren has changed, update #findNode.').toBe(0xff);
        expect(NodeChildIndexRefShift, 'TrieBlob.NodeChildRefShift has changed, update #findNode.').toBe(8);
    });
});

describe('sorting the nodes in place', () => {
    const words = [...'abcdefghijklmnopqrstuvwxyz'].flatMap((c) => [c, 'a' + c, c + 'é']);

    test('trieBlobSort restores the child order', () => {
        const trie = createTrieBlob(words);
        const nodes = new Uint32Array(trie.nodes);

        reverseChildren(nodes);
        const unsorted = new TrieBlob(nodes, trie.stringTable, trie.info);
        expect(words.every((w) => unsorted.has(w))).toBe(false);

        trieBlobSort(nodes);
        expect(nodes).toEqual(trie.nodes);
        expect(words.every((w) => unsorted.has(w))).toBe(true);
    });
});

/**
 * Sort the children of every node in place, by character index.
 *
 * Nothing needs this today. It is kept as a reference for how to do it, because the logic is costly to work out again.
 *
 * `TrieBlob` used to do this each time it was created, because building a trie could leave children out of order.
 * `TrieBlobBuilder` now sorts the nodes before it creates the `TrieBlob`.
 *
 * @param data - the nodes of a `TrieBlob`
 */
function trieBlobSort(data: Uint32Array<ArrayBuffer>): void {
    const MaskNumChildren = NodeHeaderNumChildrenMask;
    const MaskChildCharIndex = NodeMaskCharByte;

    const limit = data.length;
    let idx = 0;
    let node = data[0];
    let nc = node & MaskNumChildren;
    for (; idx < limit; idx += nc + 1, node = data[idx], nc = node & MaskNumChildren) {
        if (!nc) continue;
        const start = idx + 1;
        const end = start + nc;
        let last = 0;
        let i = start;
        for (; i < end; ++i) {
            const cIdx = data[i] & MaskChildCharIndex;
            if (last >= cIdx) break;
            last = cIdx;
        }
        if (i === end) continue;

        const sorted = data.slice(start, end).sort((a, b) => (a & MaskChildCharIndex) - (b & MaskChildCharIndex));
        sorted.forEach((v, i) => (data[start + i] = v));
    }
}

/** Reverse the children of every node in place. */
function reverseChildren(nodes: Uint32Array<ArrayBuffer>): void {
    for (let i = 0; i < nodes.length; ++i) {
        const numChildren = nodes[i] & NodeHeaderNumChildrenMask;
        nodes.subarray(i + 1, i + 1 + numChildren).reverse();
        i += numChildren;
    }
}

function countNodesMatching(blob: TrieBlob, pattern: number, mask: number): number {
    let count = 0;
    const nodes = blob.nodes;
    for (let i = 0; i < nodes.length; i++) {
        if ((nodes[i] & mask) === pattern) {
            count++;
        }
    }
    return count;
}

function countNodeLengths(blob: TrieBlob): Map<number, [number, number]> {
    const lengths = new Map<number, number>();
    const nodes = blob.nodes;
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const numChildren = node & NodeHeaderNumChildrenMask;
        i += numChildren;
        lengths.set(numChildren, (lengths.get(numChildren) || 0) + 1);
    }

    let cnt = 0;
    const entries = [...lengths.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([length, count]) => [length, [count, (cnt += count)]] as [number, [number, number]]);
    return new Map(entries);
}

function countNodeReferences(blob: TrieBlob): Map<number, number> {
    const refs = new Map<number, number>();
    const nodes = blob.nodes;
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const numChildren = node & NodeHeaderNumChildrenMask;
        for (let j = 1; j <= numChildren; j++) {
            const childRef = nodes[i + j] >>> NodeChildIndexRefShift;
            refs.set(childRef, (refs.get(childRef) || 0) + 1);
        }
        i += numChildren;
    }

    const entries = [...refs.entries()].sort((a, b) => b[1] - a[1]);

    return new Map(entries);
}

function makeCompoundable(word: string): string {
    return `+${word}+`;
}

function makeNonStrict(word: string): string {
    return `~${word.toLowerCase()}`;
}

function getWordsForDictionary(): string[] {
    // cspell:ignore wintrap
    const properNames = ['English', 'Atlantic', 'Pacific', 'Indian', 'Arctic', 'Southern'];
    const fruit = ['apple', 'banana', 'grape', 'orange', 'strawberry'];
    const emojis = ['😀', '😎', '🍎', '🍌', '🍇', '🍊', '🍓'];
    const flags = ['🇺🇸', '🇨🇦', '🇬🇧', '🇦🇺', '🇮🇳', '🇯🇵'];

    const wordLists = [properNames, properNames.map(makeNonStrict), fruit, fruit.map(makeCompoundable), emojis, flags];

    return wordLists.flat();
}
