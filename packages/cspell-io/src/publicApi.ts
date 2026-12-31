import * as asyncIterable from './async/asyncIterable.js';
import * as common from './common/index.js';
import type { CSpellIO } from './CSpellIO.js';
import * as cspellIO from './CSpellIONode.js';
import * as files from './file/index.js';
import type { BufferEncoding, EncodingChain } from './models/BufferEncoding.js';
import type { DecodableTextFileResource, FileReference, FileResource } from './models/FileResource.js';
import type { Stats } from './models/Stats.js';
import * as dataUrl from './node/dataUrl.js';
import * as urls from './node/file/url.js';
import type { TArrayBufferView } from './types.js';

// These functions return the public types. The ones in `common` return the classes, which aren't public.

/**
 * Create a file reference from a URL or another file reference.
 *
 * @example
 * const reference = createFileReference(new URL('file:///words.txt'), 'utf8, gzip');
 * // reference.encodingChain is 'utf8, gzip'
 *
 * @param urlOrReference - the URL or the file reference to use. It isn't changed.
 * @param encodingChain - optional encodings that `urlOrReference` doesn't name, such as `utf8` or `utf8, gzip`. They
 *   are added before the ones in `urlOrReference`. For example, `utf8, gzip` and a file reference in `base64` become
 *   `utf8, gzip, base64`.
 */
export function createFileReference(urlOrReference: URL | FileReference, encodingChain?: EncodingChain): FileReference {
    return common.createFileReference(urlOrReference, encodingChain);
}

/**
 * Create a copy of a file reference with a different URL.
 *
 * @param ref - the file reference to copy. It isn't changed.
 * @param newUrl - the new URL
 * @param baseFilename - optional new base filename. By default, it is the filename in `newUrl`. If `newUrl` doesn't have
 *   one, the base filename of the file reference is kept.
 * @returns a new file reference with the same encodings.
 */
export function renameFileReference(ref: FileReference, newUrl: URL, baseFilename?: string): FileReference {
    return common.renameFileReference(ref, newUrl, baseFilename);
}

/**
 * Create a text file resource from a file resource.
 *
 * The content is kept as it is. To decode it, use `decode` on the result.
 *
 * @param file - the file resource to use
 * @param encodingChain - optional encodings that `file` doesn't name, such as `utf8` or `utf8, gzip`. They are added
 *   before the ones in `file`. For example, `utf8, gzip` and a file in `base64` become `utf8, gzip, base64`.
 */
export function createTextFileResource(file: FileResource, encodingChain?: EncodingChain): DecodableTextFileResource {
    return common.createTextFileResource(file, encodingChain);
}

/**
 * Decode the content of a file resource into text or data.
 *
 * It does the same as {@link DecodableTextFileResource.decode}, for any file resource.
 *
 * @param file - the file resource to decode. It isn't changed.
 * @param encodingChain - optional encodings that the file resource doesn't name, such as `utf8` or `utf8, gzip`.
 * @returns a file resource without encodings.
 */
export function decodeFileResource(
    file: FileResource,
    encodingChain?: EncodingChain,
): Promise<DecodableTextFileResource> {
    return common.decodeFileResource(file, encodingChain);
}

/**
 * Create a copy of a file resource with a different URL.
 *
 * @param file - the file resource to copy. It isn't changed.
 * @param url - the new URL
 * @param baseFilename - optional new base filename. By default, it is the filename in `url`. If `url` doesn't have one,
 *   the base filename of the file resource is kept.
 * @returns a new file resource with the same content and encodings.
 */
export function renameFileResource(file: FileResource, url: URL, baseFilename?: string): FileResource {
    return common.renameFileResource(file, url, baseFilename);
}

// Only the public versions below are deprecated. The package still uses some of the internal ones.

/**
 * Write text to a file on disk.
 *
 * The file is compressed if its name ends in `.gz`.
 *
 * @deprecated Use `writeFile` of the virtual file system instead. See {@link getDefaultVirtualFs}.
 */
export function writeToFile(
    filename: string,
    data: string | Iterable<string> | AsyncIterable<string>,
    encoding?: BufferEncoding,
): Promise<void> {
    return files.writeToFile(filename, data, encoding);
}

/**
 * Write text to a file on disk, one part at a time.
 *
 * The file is compressed if its name ends in `.gz`.
 *
 * @deprecated Use `writeFile` of the virtual file system instead. See {@link getDefaultVirtualFs}.
 */
export function writeToFileIterable(
    filename: string,
    data: Iterable<string> | AsyncIterable<string>,
    encoding?: BufferEncoding,
): Promise<void> {
    return files.writeToFileIterable(filename, data, encoding);
}

/**
 * Write text to a file on disk, one part at a time.
 *
 * It is the same as {@link writeToFileIterable}.
 *
 * @deprecated Use `writeFile` of the virtual file system instead. See {@link getDefaultVirtualFs}.
 */
export function writeToFileIterableP(
    filename: string,
    data: Iterable<string> | AsyncIterable<string>,
    encoding?: BufferEncoding,
): Promise<void> {
    return files.writeToFileIterableP(filename, data, encoding);
}

/**
 * Get the size and the modification time of a file.
 *
 * It doesn't throw. If it fails, it returns the error.
 *
 * @deprecated Use `stat` of the virtual file system instead. It is asynchronous. See {@link getDefaultVirtualFs}.
 */
export function getStatSync(filenameOrUri: string): Stats | Error {
    return files.getStatSync(filenameOrUri);
}

/**
 * Get the shared {@link CSpellIO}.
 *
 * @deprecated Use {@link getDefaultVirtualFs} instead.
 */
export function getDefaultCSpellIO(): CSpellIO {
    return cspellIO.getDefaultCSpellIO();
}

/**
 * Read and write files directly, without the virtual file system.
 *
 * @deprecated Use {@link getDefaultVirtualFs} instead.
 */
export const CSpellIONode: typeof cspellIO.CSpellIONode = cspellIO.CSpellIONode;

/**
 * Read and write files directly, without the virtual file system.
 *
 * @deprecated Use {@link VirtualFS} instead.
 */
export type CSpellIONode = cspellIO.CSpellIONode;

/**
 * Collect the values of an iterable into an array.
 *
 * @deprecated Use `toArray` from `@cspell/cspell-pipe/async` instead.
 */
export function asyncIterableToArray<T>(iterable: AsyncIterable<T> | Iterable<T> | Iterable<Promise<T>>): Promise<T[]> {
    return asyncIterable.toArray(iterable);
}

/**
 * Check if a URL is a `file:` URL.
 *
 * @deprecated Use `isFileURL` from `@cspell/url` instead.
 */
export function isFileURL(url: URL | string): boolean {
    return urls.isFileURL(url);
}

/**
 * Get the URL of the directory that a URL is in.
 *
 * A URL without directories, such as a `data:` URL, is returned as it is.
 *
 * @deprecated Use `urlParent` from `@cspell/url` instead.
 */
export function urlDirname(url: string | URL): URL {
    return urls.urlDirname(url);
}

/**
 * Create a `data:` URL, as a string.
 *
 * @param data - the content. A string is stored as UTF-8.
 * @param mediaType - the MIME type, such as `text/plain`.
 * @param attributes - optional attributes to add, such as `[['filename', 'words.txt']]`.
 * @deprecated There is no replacement.
 */
export function encodeDataUrl(
    data: string | TArrayBufferView | Uint8Array<ArrayBuffer>,
    mediaType: string,
    attributes?: Iterable<readonly [string, string]> | undefined,
): string {
    return dataUrl.encodeDataUrl(data, mediaType, attributes);
}

/**
 * Create a `data:` URL.
 *
 * @param data - the content. A string is stored as UTF-8.
 * @param mediaType - the MIME type, such as `text/plain`.
 * @param attributes - optional attributes to add, such as `[['filename', 'words.txt']]`.
 * @deprecated There is no replacement.
 */
export function toDataUrl(
    data: string | TArrayBufferView,
    mediaType: string,
    attributes?: Iterable<[string, string]> | undefined,
): URL {
    return dataUrl.toDataUrl(data, mediaType, attributes);
}
