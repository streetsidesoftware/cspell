import type { FileResource } from '../../models/FileResource.js';
import { filenameFromUrl } from '../url/filenameFromUrl.js';

/** Without `baseFilename`, use the filename in `url`. If there is none, keep the one in `file`. */
export function renameFileResource(file: FileResource, url: URL, baseFilename?: string): FileResource {
    const { content, encoding, encodingChain } = file;
    const newBaseFilename = baseFilename ?? filenameFromUrl(url) ?? file.baseFilename;
    return { url, content, encoding, encodingChain, baseFilename: newBaseFilename };
}
