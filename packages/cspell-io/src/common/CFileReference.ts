import type { BufferEncoding, EncodingChain } from '../models/BufferEncoding.js';
import type { FileReference, FileResourceRequest, UrlOrReference } from '../models/FileResource.js';
import { toFileURL } from '../node/file/url.js';
import { joinEncodingChains } from './encodingChain.js';
import { filenameFromUrl } from './filenameFromUrl.js';

export interface CFileReferenceJson {
    url: string;
    encoding?: BufferEncoding | undefined;
    encodingChain?: EncodingChain | undefined;
    baseFilename?: string | undefined;
}

export class CFileReference implements FileReference {
    /**
     * Use to ensure the nominal type separation between CFileReference and FileReference
     * See: https://github.com/microsoft/TypeScript/wiki/FAQ#when-and-why-are-classes-nominal
     */
    private _?: undefined;

    constructor(
        readonly url: URL,
        readonly encoding: BufferEncoding | undefined,
        readonly baseFilename: string | undefined,
        readonly encodingChain?: EncodingChain | undefined,
    ) {}

    static isCFileReference(obj: unknown): obj is CFileReference {
        return obj instanceof CFileReference;
    }

    /** Create a file reference. `encodingChain` is added before the encodings in `fileReference`. */
    static from(fileReference: FileReference | URL, encodingChain?: EncodingChain): CFileReference {
        const ref = toCFileReference(fileReference);
        return encodingChain ? ref.with({ encodingChain: joinEncodingChains(encodingChain, ref.encodingChain) }) : ref;
    }

    /** Create a copy with other values. A value that is given as `undefined` is removed. */
    with(change: Partial<FileReference>): CFileReference {
        return CFileReference.from({ ...this, ...change });
    }

    toJSON(): CFileReferenceJson {
        return {
            url: this.url.href,
            encoding: this.encoding,
            encodingChain: this.encodingChain,
            baseFilename: this.baseFilename,
        };
    }
}

function toCFileReference(fileReference: FileReference | URL): CFileReference {
    if (CFileReference.isCFileReference(fileReference)) return fileReference;
    if (fileReference instanceof URL) return new CFileReference(fileReference, undefined, undefined);
    const { url, encoding, baseFilename, encodingChain } = fileReference;
    return new CFileReference(url, encoding, baseFilename, encodingChain);
}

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
    return CFileReference.from(urlOrReference, encodingChain);
}

export function toFileReference(file: UrlOrReference): FileReference {
    return CFileReference.from(typeof file === 'string' ? toFileURL(file) : file);
}

export function isFileReference(ref: UrlOrReference): ref is FileReference {
    return CFileReference.isCFileReference(ref) || (!(ref instanceof URL) && typeof ref !== 'string');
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
    const newBaseFilename = baseFilename ?? filenameFromUrl(newUrl) ?? ref.baseFilename;
    return CFileReference.from(ref).with({ url: newUrl, baseFilename: newBaseFilename });
}

export function toFileResourceRequest(
    file: UrlOrReference,
    encoding?: BufferEncoding,
    signal?: AbortSignal,
): FileResourceRequest {
    const fileReference = typeof file === 'string' ? toFileURL(file) : file;
    if (fileReference instanceof URL) return { url: fileReference, encoding, signal };
    return { url: fileReference.url, encoding: encoding ?? fileReference.encoding, signal };
}
