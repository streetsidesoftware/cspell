export { encodeDataUrl, toDataUrl } from './common/dataUrl.js';
export { getStat, readFileText } from './file/index.js';
export { isUrlLike, toFileURL, toURL, urlBasename } from './lib/url/url.js';
export { urlOrReferenceToUrl } from './lib/url/urlOrReferenceToUrl.js';
export type { BufferEncoding, EncodingChain, TextEncoding } from './models/BufferEncoding.js';
export type { CSpellIO } from './models/CSpellIO.js';
export type {
    DecodableTextFileResource,
    FileReference,
    FileResource,
    TextFileResource,
} from './models/FileResource.js';
export type { Stats } from './models/Stats.js';
export { FileType as VFileType } from './models/Stats.js';
export { compareStats } from './platform/common/stat.js';
export {
    asyncIterableToArray,
    createFileReference,
    createTextFileResource,
    CSpellIONode,
    decodeFileResource,
    getDefaultCSpellIO,
    getStatSync,
    isFileURL,
    renameFileReference,
    renameFileResource,
    urlDirname,
    writeToFile,
    writeToFileIterable,
    writeToFileIterableP,
} from './publicApi.js';
export type {
    VFileSystem,
    VFileSystemCore,
    VFileSystemProvider,
    VFindEntryType,
    VFindUpPredicate,
    VFindUpURLOptions,
    VfsDirEntry,
    VfsStat,
    VirtualFS,
    VProviderFileSystem,
} from './vfs/index.js';
export { CSPELL_VFS_PROTOCOL, FSCapabilityFlags } from './vfs/index.js';
export { createVirtualFS, getDefaultVirtualFs } from './VirtualFS/CVirtualFS.js';
export { createRedirectProvider } from './VirtualFS/redirectProvider.js';
