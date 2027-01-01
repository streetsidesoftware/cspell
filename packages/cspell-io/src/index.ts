export { encodeDataUrl, toDataUrl } from './common/dataUrl.js';
export { compareStats, urlOrReferenceToUrl } from './common/index.js';
export type { CSpellIO } from './CSpellIO.js';
export { getStat, readFileText } from './file/index.js';
export type { BufferEncoding, EncodingChain, TextEncoding } from './models/BufferEncoding.js';
export type {
    DecodableTextFileResource,
    FileReference,
    FileResource,
    TextFileResource,
} from './models/FileResource.js';
export type { Stats } from './models/Stats.js';
export { FileType as VFileType } from './models/Stats.js';
export { isUrlLike, toFileURL, toURL, urlBasename } from './node/file/url.js';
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
} from './VirtualFS/index.js';
export {
    createRedirectProvider,
    createVirtualFS,
    CSPELL_VFS_PROTOCOL,
    FSCapabilityFlags,
    getDefaultVirtualFs,
} from './VirtualFS/index.js';
