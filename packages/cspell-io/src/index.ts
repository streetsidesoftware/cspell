export { encodeDataUrl, toDataUrl } from './common/dataUrl.js';
export { getStat, readFileText } from './file/index.js';
export { isUrlLike, toFileURL, toURL, urlBasename, urlOrReferenceToUrl } from './lib/url/index.js';
export type {
    BufferEncoding,
    CSpellIO,
    DecodableTextFileResource,
    EncodingChain,
    FileReference,
    FileResource,
    Stats,
    TextEncoding,
    TextFileResource,
} from './models/index.js';
export { FileType as VFileType } from './models/index.js';
export { compareStats } from './platform/common/index.js';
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
