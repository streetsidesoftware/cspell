import { describe, expect, test } from 'vitest';

import { Collection, ShallowObjectCollection } from './ObjectCollection.js';

const objects = (function () {
    const empty = {};
    const a = { name: 'a' };
    const b = { name: 'b' };
    const bb = { name: 'b', value: 42 };
    const c = { kind: 'c', name: 'a' };
    const n = { kind: 'c', a };
    const ab = { a: a, b: b };
    const arr = ['hello', a, b, c];
    return { empty, a, b, bb, c, n, ab, arr };
})();

describe('ObjectCollection', () => {
    const { empty, a, b, bb, c, n, ab } = objects;
    test.each`
        objects                                                                    | expected
        ${[a, b, { ...a }, bb, c, n, empty, {}]}                                   | ${[a, b, a, bb, c, n, empty, empty]}
        ${['', 0, a, 42, empty, c, 'hello', {}, { ...c }]}                         | ${['', 0, a, 42, empty, c, 'hello', empty, c]}
        ${[a, b, n, ab, { a: { ...a }, b: { ...b } }, { kind: 'c', a: { ...a } }]} | ${[a, b, n, ab, ab, n]}
    `('ShallowObjectCollection $objects', ({ objects, expected }: { objects: object[]; expected: unknown[] }) => {
        const c = new ShallowObjectCollection();
        const r = objects.map((v) => c.get(v));
        expect(r).toEqual(expected);
    });
});

describe('Collection', () => {
    const { empty, a, b, bb, c, n, ab, arr } = objects;
    const sym = Symbol('test');
    const f = Object.freeze({ ...a });

    test.each`
        objects                                                                    | expected                                       | comment
        ${[a, b, { ...a }, bb, c, n, empty, {}]}                                   | ${[a, b, a, bb, c, n, empty, empty]}           | ${''}
        ${['', 0, a, 42, empty, c, 'hello', {}, { ...c }]}                         | ${['', 0, a, 42, empty, c, 'hello', empty, c]} | ${''}
        ${[a, b, n, ab, { a: { ...a }, b: { ...b } }, { kind: 'c', a: { ...a } }]} | ${[a, b, n, ab, ab, n]}                        | ${'Nested objects match objects in collection'}
        ${[a, { ...a, b: undefined }]}                                             | ${[a, a]}                                      | ${'Undefined values are removed.'}
        ${[describe, undefined, null, 0, sym, sym]}                                | ${[describe, undefined, null, 0, sym, sym]}    | ${'random things'}
        ${[arr, ['hello', a, b, c]]}                                               | ${[arr, arr]}                                  | ${'arrays'}
        ${[a, f]}                                                                  | ${[a, a]}                                      | ${'first object wins'}
        ${[f, a]}                                                                  | ${[f, f]}                                      | ${'reverse frozen objects'}
    `('Collection $comment $objects', ({ objects, expected }: { objects: object[]; expected: unknown[] }) => {
        const c = new Collection();
        const r = objects.map((v) => c.add(v));
        expect(r).toEqual(expected);
        for (let i = 0; i < r.length; ++i) {
            expect(r[i]).toBe(expected[i]);
        }
    });

    test('shares nested objects between different objects', () => {
        const collection = new Collection();
        const x = collection.add({ id: 1, line: { offset: 5 }, words: [{ word: 'one' }] });
        const y = collection.add({ id: 2, line: { offset: 5 }, words: [{ word: 'one' }, { word: 'two' }] });

        expect(y).toEqual({ id: 2, line: { offset: 5 }, words: [{ word: 'one' }, { word: 'two' }] });
        expect(y.line).toBe(x.line);
        expect(y.words[0]).toBe(x.words[0]);
    });

    test.each`
        first               | second
        ${['a', undefined]} | ${['a']}
        ${['a']}            | ${{ 0: 'a' }}
        ${{ v: 1 }}         | ${{ v: '1' }}
        ${{ v: null }}      | ${{}}
        ${{ a: 1, b: 2 }}   | ${{ 'a":1,"b': 2 }}
        ${{ v: {} }}        | ${{ v: '#0' }}
    `('keeps $first and $second apart', ({ first, second }) => {
        const collection = new Collection();
        expect(collection.add(first)).toBe(first);
        expect(collection.add(second)).toBe(second);
    });

    test('freezes the objects at every level', () => {
        const value = new Collection().add({ line: { offset: 5 } });
        expect(Object.isFrozen(value)).toBe(true);
        expect(Object.isFrozen(value.line)).toBe(true);
    });

    test('keeps the objects in use and drops the others when it is full', () => {
        const collection = new Collection(2);
        const used = collection.add({ id: 'used' });
        const unused = collection.add({ id: 'unused' });

        for (let i = 0; i < 10; ++i) {
            collection.add({ id: i });
            expect(collection.add({ id: 'used' })).toBe(used);
        }

        expect(collection.add({ id: 'unused' })).not.toBe(unused);
    });
});
