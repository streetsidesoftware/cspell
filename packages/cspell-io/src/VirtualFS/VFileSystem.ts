import type {
    ContentEncodings,
    DecodableTextFileResource,
    DirEntry,
    EncodingChain,
    FileReference,
    FileResource,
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

export interface VFileSystemReadFileOptions extends ContentEncodings {
    /**
     * The signal to use to abort the request.
     */
    readonly signal?: AbortSignal | undefined;
    /**
     * Decodes the content.
     *
     * With `false`, the content is returned as it is stored. The encodings of the result say how to decode it.
     *
     * @default true
     */
    readonly decode?: boolean | undefined;
}

export interface VFileSystemCore {
    /**
     * Read a file, and decode its content.
     *
     * The encodings that are given in `options` are added before the ones in the file reference. For example, a file
     * reference in `base64` that is read with `utf8, gzip` is decoded as `utf8, gzip, base64`. To leave out the encodings
     * of a file reference, read its URL.
     *
     * Compressed content is recognized, so `gzip` can be left out at the end.
     *
     * The `url` of a file that is read from a `data:` URL doesn't have the data, such as
     * `data:text/plain;filename=words.txt`. The data is only in `content`.
     *
     * @example
     * const file = await fs.readFile(url, 'utf8, gzip, base64');
     * const text = file.getText();
     *
     * @example
     * const stored = await fs.readFile(url, { encodingChain: 'utf8, gzip, base64', decode: false });
     * // stored.content is in base64
     * const file = await stored.decode();
     *
     * @param url - URL or file reference to read
     * @param options - options for reading the file, or its encodings, such as `utf8` or `utf8, gzip`.
     */
    readFile(
        url: UrlOrReference,
        options?: VFileSystemReadFileOptions | EncodingChain,
    ): Promise<DecodableTextFileResource>;
    /**
     * Write a file.
     *
     * - A string is stored as bytes. If the last encoding of `file` is a text encoding, that one is used, otherwise
     *   `utf8`.
     * - Bytes are stored as they are.
     * - A local file with a name that ends in `.gz` is compressed, unless the content already is.
     *
     * @example
     * const file = createTextFileResource({ url, content: 'hello' });
     * const reference = await fs.writeFile(await file.encode('utf8, gzip'));
     * const text = (await fs.readFile(reference)).getText();
     * // text is 'hello'
     *
     * @param file - the file to write
     * @returns a file reference with the encodings that are needed to read the file.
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
