import * as common from './common/index.js';
import type { EncodingChain } from './models/BufferEncoding.js';
import type { DecodableTextFileResource, FileReference, FileResource } from './models/FileResource.js';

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
