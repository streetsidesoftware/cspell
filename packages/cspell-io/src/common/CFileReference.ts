import type { BufferEncoding } from '../models/BufferEncoding.js';
import type { FileReference, FileResourceRequest, UrlOrReference } from '../models/FileResource.js';
import { toFileURL } from '../node/file/url.js';
import { filenameFromUrl } from './filenameFromUrl.js';

export interface CFileReferenceJson {
    url: string;
    encoding?: string | undefined;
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
    ) {}

    static isCFileReference(obj: unknown): obj is CFileReference {
        return obj instanceof CFileReference;
    }

    static from(fileReference: FileReference): CFileReference;
    static from(url: URL, encoding?: BufferEncoding, baseFilename?: string | undefined): CFileReference;
    static from(fileReference: FileReference | URL, encoding?: BufferEncoding, baseFilename?: string): CFileReference {
        if (CFileReference.isCFileReference(fileReference)) return fileReference;
        if (fileReference instanceof URL) return new CFileReference(fileReference, encoding, baseFilename);
        return new CFileReference(fileReference.url, fileReference.encoding, fileReference.baseFilename);
    }

    public toJson(): CFileReferenceJson {
        return {
            url: this.url.href,
            encoding: this.encoding,
            baseFilename: this.baseFilename,
        };
    }
}

/**
 *
 * @param file - a URL, file path, or FileReference
 * @param encoding - optional encoding used to decode the file.
 * @param baseFilename - optional base filename used with data URLs.
 * @returns a FileReference
 */
export function toFileReference(file: UrlOrReference, encoding?: BufferEncoding, baseFilename?: string): FileReference {
    const fileReference = typeof file === 'string' ? toFileURL(file) : file;
    if (fileReference instanceof URL) return new CFileReference(fileReference, encoding, baseFilename);
    return CFileReference.from(fileReference);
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
 *   one, such as a `data:` URL, the base filename of the file reference is kept.
 * @returns a new file reference with the same encoding.
 */
export function renameFileReference(ref: FileReference, newUrl: URL, baseFilename?: string): FileReference {
    const newBaseFilename = baseFilename ?? filenameFromUrl(newUrl) ?? ref.baseFilename;
    return new CFileReference(newUrl, ref.encoding, newBaseFilename);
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
