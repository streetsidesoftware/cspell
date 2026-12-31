import { decodeDataUrl, guessMimeType, removeDataFromUrl, toDataUrl } from '../common/dataUrl.js';
import { filenameFromUrl } from '../common/filenameFromUrl.js';
import { urlOrReferenceToUrl } from '../common/urlOrReferenceToUrl.js';
import type { FileReference, FileResource, Stats } from '../models/index.js';
import { FileType } from '../models/Stats.js';
import type { UrlOrReference } from './VFileSystem.js';
import { FSCapabilityFlags } from './VFileSystem.js';
import type { VFileSystemProvider, VProviderFileSystem } from './VirtualFS.js';

/**
 * Create a provider for `data:` URLs.
 *
 * The content of the file is in the URL, so it works in a browser and in Node.js.
 */
export function createDataUrlProvider(): VFileSystemProvider {
    const name = 'DataUrl';
    const dispose = () => undefined;
    const fs: VProviderFileSystem = {
        providerInfo: { name },
        capabilities: FSCapabilityFlags.Stat | FSCapabilityFlags.ReadWrite,
        stat,
        readFile,
        writeFile,
        readDirectory: async () => {
            throw new Error('A data: URL is not a directory.');
        },
        dispose,
        [Symbol.dispose]: dispose,
    };

    return {
        name,
        getFileSystem: (url) => (url.protocol === 'data:' ? fs : undefined),
    };
}

async function stat(urlRef: UrlOrReference): Promise<Stats> {
    const { data } = decodeDataUrl(urlOrReferenceToUrl(urlRef));
    return { size: data.byteLength, mtimeMs: 0, fileType: FileType.File };
}

async function readFile(urlRef: UrlOrReference): Promise<FileResource> {
    const url = urlOrReferenceToUrl(urlRef);
    const { data } = decodeDataUrl(url);
    return { url: removeDataFromUrl(url), content: data, baseFilename: filenameFromUrl(url) };
}

/**
 * Store the content in a new URL, exactly as given.
 *
 * The filename only describes the content. A name that ends in `.gz` doesn't compress it.
 *
 * If the filename doesn't tell the media type, the one in the given URL is used.
 */
async function writeFile(file: FileResource): Promise<FileReference> {
    const { baseFilename, content } = file;
    const [urlMediaType] = file.url.pathname.split(/[;,]/, 1);
    const mediaType = (baseFilename && guessMimeType(baseFilename)) || urlMediaType || 'text/plain';
    const url = toDataUrl(content, mediaType, baseFilename ? [['filename', baseFilename]] : []);
    return { url, baseFilename };
}
