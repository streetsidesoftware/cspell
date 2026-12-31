import type {
    BufferEncoding,
    DecodableTextFileResource,
    DirEntry,
    EncodingChain,
    FileReference,
    FileResource,
    ReadFileOptions,
    Stats,
} from '../models/index.js';

export type UrlOrReference = URL | FileReference;

export enum FSCapabilityFlags {
    None = 0,
    Stat = 1 << 0,
    Read = 1 << 1,
    Write = 1 << 2,
    ReadWrite = Read | Write,
    ReadDir = 1 << 3,
    WriteDir = 1 << 4,
    ReadWriteDir = ReadDir | WriteDir,
}

export interface FileSystemProviderInfo {
    name: string;
}

export interface VFileSystemReadFileOptions extends ReadFileOptions {
    /**
     * The known encodings of the content before `encoding`, in the order they were applied, such as `utf8, gzip`.
     *
     * A named encoding is always used, even if the content looks different. Leave out any that aren't known.
     */
    encodingChain?: EncodingChain | undefined;
    /**
     * Whether to decode the content.
     *
     * - `true`: the content is decoded, and the file has no encoding.
     * - `false`: the content is exactly as it is stored. The `encodingChain` and the `encoding` of the file say what is
     *   known about how to decode it.
     *
     * @default true
     */
    decode?: boolean | undefined;
}

export interface VFileSystemCore {
    /**
     * Read a file, and decode its content.
     *
     * @param url - URL to read
     * @param encoding - the known encoding of the content, such as `utf8`.
     */
    readFile(url: UrlOrReference, encoding: BufferEncoding): Promise<DecodableTextFileResource>;
    /**
     * Read a file, and decode its content.
     *
     * @param url - URL to read
     * @param options - options for reading the file, or its encoding chain, such as `utf8, gzip`.
     */
    readFile(
        url: UrlOrReference,
        options?: VFileSystemReadFileOptions | EncodingChain,
    ): Promise<DecodableTextFileResource>;
    /**
     * Write a file.
     *
     * - A string is written in the text encoding at the end of the file's encodings, or else in `utf8`.
     * - Bytes are written as they are.
     *
     * @param file - the file to write
     * @returns a reference to read the file with. Its `encodingChain` has the encodings of the file.
     */
    writeFile(file: FileResource): Promise<FileReference>;
    /**
     * Get the stats for a url.
     * @param url - Url to fetch stats for.
     */
    stat(url: UrlOrReference): Promise<VfsStat>;
    /**
     * Read the directory entries for a url.
     * The url should end with `/` to indicate a directory.
     * @param url - the url to read the directory entries for.
     */
    readDirectory(url: URL): Promise<VfsDirEntry[]>;
    /**
     * Get the capabilities for a URL.
     * The capabilities can be more restrictive than the general capabilities of the provider.
     * @param url - the url to try
     */
    getCapabilities(url: URL): Readonly<FSCapabilities>;
    /**
     * Information about the provider.
     * It is up to the provider to define what information is available.
     */
    providerInfo: Readonly<FileSystemProviderInfo>;
    /**
     * Indicates that a provider was found for the url.
     */
    hasProvider: boolean;
}

export interface VFileSystem extends VFileSystemCore {
    findUp(
        name: string | string[] | VFindUpPredicate,
        from: URL,
        options?: VFindUpURLOptions,
    ): Promise<URL | undefined>;
}

export interface FSCapabilities {
    readonly flags: FSCapabilityFlags;
    readonly readFile: boolean;
    readonly writeFile: boolean;
    readonly readDirectory: boolean;
    readonly writeDirectory: boolean;
    readonly stat: boolean;
}

export interface VfsStat extends Stats {
    isDirectory(): boolean;
    isFile(): boolean;
    isUnknown(): boolean;
    isSymbolicLink(): boolean;
}

export interface VfsDirEntry extends DirEntry {
    isDirectory(): boolean;
    isFile(): boolean;
    isUnknown(): boolean;
    isSymbolicLink(): boolean;
}

export type VFindEntryType = 'file' | 'directory' | '!file' | '!directory';

export interface VFindUpURLOptions {
    type?: VFindEntryType;
    stopAt?: URL | URL[];
}

export type VFindUpPredicate = (dir: URL) => URL | undefined | Promise<URL | undefined>;
