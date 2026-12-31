import { describe, expect, expectTypeOf, test } from 'vitest';

import type { DecodableTextFileResource, FileReference, FileResource } from './index.js';
import {
    createFileReference,
    createTextFileResource,
    decodeFileResource,
    renameFileReference,
    renameFileResource,
} from './index.js';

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
