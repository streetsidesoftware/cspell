import { toFileURL } from '../../lib/url/url.js';
import type { BufferEncoding } from '../../models/BufferEncoding.js';
import type { UrlOrFilenameOrReference } from '../../models/FileResource.js';

export interface FileResourceRequest {
    /**
     * The URL of the File
     */
    readonly url: URL;

    /**
     * The encoding to use when reading the file.
     */
    readonly encoding?: BufferEncoding | undefined;

    /**
     * The signal to use to abort the request.
     */
    readonly signal?: AbortSignal | undefined;
}

export function toFileResourceRequest(
    file: UrlOrFilenameOrReference,
    encoding?: BufferEncoding,
    signal?: AbortSignal,
): FileResourceRequest {
    const fileReference = typeof file === 'string' ? toFileURL(file) : file;
    if (fileReference instanceof URL) return { url: fileReference, encoding, signal };
    return { url: fileReference.url, encoding: encoding ?? fileReference.encoding, signal };
}
