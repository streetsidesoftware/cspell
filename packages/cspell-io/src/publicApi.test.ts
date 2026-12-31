import { readFile } from 'node:fs/promises';

import { describe, expect, expectTypeOf, test } from 'vitest';

import type { CSpellIO, DecodableTextFileResource, FileReference, FileResource } from './index.js';
import {
    asyncIterableToArray,
    createFileReference,
    createTextFileResource,
    CSpellIONode,
    decodeFileResource,
    encodeDataUrl,
    getDefaultCSpellIO,
    getStatSync,
    isFileURL,
    renameFileReference,
    renameFileResource,
    toDataUrl,
    urlDirname,
    writeToFile,
    writeToFileIterable,
    writeToFileIterableP,
} from './index.js';
import { makePathToFile, pathToTemp } from './test/test.helper.js';

describe('publicApi', () => {
    const url = new URL('file:///words.txt');
    const newUrl = new URL('file:///new.txt');
    const file: FileResource = { url, content: 'aGk=', encoding: 'base64' };

    test('file references', () => {
        const ref = createFileReference({ url, encoding: 'base64' }, 'utf8');
        expect(ref).toEqual({ url, encodingChain: 'utf8', encoding: 'base64' });
        expect(renameFileReference(ref, newUrl)).toEqual({ ...ref, url: newUrl, baseFilename: 'new.txt' });
        expect(renameFileReference(ref, newUrl, 'a.txt').baseFilename).toBe('a.txt');
    });

    test('file resources', async () => {
        const resource = createTextFileResource(file, 'utf8');
        expect(resource).toEqual(expect.objectContaining({ ...file, encodingChain: 'utf8' }));
        expect((await decodeFileResource(file, 'utf8')).content).toBe('hi');
        expect(renameFileResource(file, newUrl).baseFilename).toBe('new.txt');
        expect(renameFileResource(file, newUrl, 'a.txt').baseFilename).toBe('a.txt');
    });

    test('the classes are not in the public types', () => {
        expectTypeOf(createFileReference).returns.toEqualTypeOf<FileReference>();
        expectTypeOf(renameFileReference).returns.toEqualTypeOf<FileReference>();
        expectTypeOf(createTextFileResource).returns.toEqualTypeOf<DecodableTextFileResource>();
        expectTypeOf(decodeFileResource).returns.resolves.toEqualTypeOf<DecodableTextFileResource>();
        expectTypeOf(renameFileResource).returns.toEqualTypeOf<FileResource>();
    });
});

describe('deprecated functions', () => {
    test.each`
        name                      | write
        ${'writeToFile'}          | ${writeToFile}
        ${'writeToFileIterable'}  | ${writeToFileIterable}
        ${'writeToFileIterableP'} | ${writeToFileIterableP}
    `('$name', async ({ name, write }) => {
        const filename = pathToTemp(name + '.txt');
        await makePathToFile(filename);
        await write(filename, ['one', ' two'], 'utf16le');
        expect(await readFile(filename, 'utf16le')).toBe('\uFEFFone two');
    });

    test('getStatSync', () => {
        expect(getStatSync(import.meta.filename)).toEqual(expect.objectContaining({ size: expect.any(Number) }));
        expect(getStatSync(import.meta.filename + '.missing')).toBeInstanceOf(Error);
    });

    test('CSpellIO', () => {
        expect(getDefaultCSpellIO()).toBeInstanceOf(CSpellIONode);
        expect(getDefaultCSpellIO()).toBe(getDefaultCSpellIO());
        expectTypeOf(new CSpellIONode()).toEqualTypeOf<CSpellIONode>();
        expectTypeOf(getDefaultCSpellIO).returns.toEqualTypeOf<CSpellIO>();
    });

    test('asyncIterableToArray', async () => {
        expect(await asyncIterableToArray([1, 2])).toEqual([1, 2]);
    });

    test('URLs', () => {
        expect(isFileURL('file:///words.txt')).toBe(true);
        expect(isFileURL('https://example.com/words.txt')).toBe(false);
        expect(urlDirname('file:///en/words.txt').href).toBe('file:///en/');
    });

    test('data: URLs', () => {
        const expected = 'data:text/plain;charset=utf-8;filename=a.txt,hi';
        expect(encodeDataUrl('hi', 'text/plain', [['filename', 'a.txt']])).toBe(expected);
        expect(toDataUrl('hi', 'text/plain', [['filename', 'a.txt']]).href).toBe(expected);
    });
});
