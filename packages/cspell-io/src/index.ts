export { toArray as asyncIterableToArray } from './async/asyncIterable.js';
export { encodeDataUrl, toDataUrl } from './common/dataUrl.js';
export { compareStats, urlOrReferenceToUrl } from './common/index.js';
export type { CSpellIO } from './CSpellIO.js';
export { CSpellIONode, getDefaultCSpellIO } from './CSpellIONode.js';
export {
    getStat,
    getStatSync,
    readFileText,
    writeToFile,
    writeToFileIterable,
    writeToFileIterableP,
} from './file/index.js';
export type { BufferEncoding, EncodingChain, TextEncoding } from './models/BufferEncoding.js';
export type {
    DecodableTextFileResource,
    FileReference,
    FileResource,
    TextFileResource,
} from './models/FileResource.js';
export type { Stats } from './models/Stats.js';
export { FileType as VFileType } from './models/Stats.js';
export { isFileURL, isUrlLike, toFileURL, toURL, urlBasename, urlDirname } from './node/file/url.js';
export {
    createFileReference,
    createTextFileResource,
    decodeFileResource,
    renameFileReference,
    renameFileResource,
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
