import type { BufferEncoding, EncodingChain } from '../../models/BufferEncoding.js';
import type { FileReference, UrlOrFilenameOrReference } from '../../models/FileResource.js';
import { filenameFromUrl } from '../url/filenameFromUrl.js';
import { toFileURL } from '../url/url.js';
import { joinEncodingChains } from './encodingChain.js';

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

    static from(fileReference: FileReference | URL): CFileReference {
        if (CFileReference.isCFileReference(fileReference)) return fileReference;
        if (fileReference instanceof URL) return new CFileReference(fileReference, undefined, undefined);
        const { url, encoding, baseFilename, encodingChain } = fileReference;
        return new CFileReference(url, encoding, baseFilename, encodingChain);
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

/** Add `encodingChain` before the encodings in `urlOrReference`. */
export function createFileReference(
    urlOrReference: URL | FileReference,
    encodingChain?: EncodingChain,
): CFileReference {
    const ref = CFileReference.from(urlOrReference);
    return encodingChain ? ref.with({ encodingChain: joinEncodingChains(encodingChain, ref.encodingChain) }) : ref;
}

export function toFileReference(file: UrlOrFilenameOrReference): CFileReference {
    return CFileReference.from(typeof file === 'string' ? toFileURL(file) : file);
}

export function isFileReference(ref: UrlOrFilenameOrReference): ref is FileReference {
    return CFileReference.isCFileReference(ref) || (!(ref instanceof URL) && typeof ref !== 'string');
}

/** Without `baseFilename`, use the filename in `newUrl`. If there is none, keep the one in `ref`. */
export function renameFileReference(ref: FileReference, newUrl: URL, baseFilename?: string): CFileReference {
    const newBaseFilename = baseFilename ?? filenameFromUrl(newUrl) ?? ref.baseFilename;
    return CFileReference.from(ref).with({ url: newUrl, baseFilename: newBaseFilename });
}
