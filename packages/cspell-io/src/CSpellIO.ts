import type { FileReference, TextFileResource, UrlOrFilename, UrlOrReference } from './models/FileResource.js';
import type { DirEntry, ReadFileOptionsOrEncoding, Stats } from './models/index.js';

export interface CSpellIO {
    /**
     * Read a file. The content is returned as it is stored.
     *
     * To decode it, use `decodeFileResource`, or read the file through the virtual file system.
     *
     * @param urlOrFilename - uri of the file to read
     * @param options - optional options for reading the file, or its encoding.
     * @returns the file. Its `encoding` is the one that was given, if any.
     */
    readFile(urlOrFilename: UrlOrReference, options?: ReadFileOptionsOrEncoding): Promise<TextFileResource>;
    /**
     * Write content to a file.
     *
     * - A string is written in the text encoding at the end of the encoding in `urlOrFilename`, or else in `utf8`.
     * - Bytes are written as they are.
     * - If the filename ends in `.gz`, the content is compressed, unless it already is.
     *
     * Only `file:` and `data:` URLs can be written. Writing to a `data:` URL creates a new URL with the content.
     *
     * @param urlOrFilename - uri, or a reference that also has the encoding of `content`.
     * @param content - string or bytes to write.
     * @returns a reference to read the file with. It has the encoding of the file.
     */
    writeFile(urlOrFilename: UrlOrReference, content: string | ArrayBufferView): Promise<FileReference>;
    /**
     * Read a directory.
     * @param urlOrFilename - uri
     */
    readDirectory(urlOrFilename: string | URL): Promise<DirEntry[]>;
    /**
     * Get Stats on a uri.
     * @param urlOrFilename - uri to fetch stats on
     * @returns Stats if successful.
     */
    getStat(urlOrFilename: UrlOrReference): Promise<Stats>;
    /**
     * Get Stats on a uri.
     * @param urlOrFilename - uri to fetch stats on
     * @returns Stats if successful, otherwise it throws an error.
     * @deprecated Use `getStat` instead.
     */
    getStatSync(urlOrFilename: UrlOrReference): Stats;
    /**
     * Compare two Stats.
     * @param left - left stat
     * @param right - right stat
     * @returns 0 if they are equal and non-zero if they are not.
     */
    compareStats(left: Stats, right: Stats): number;

    /**
     * Convert a string to a URL
     * @param urlOrFilename - string or URL to convert.
     *   If it is a URL, then it is just returned as is.
     *   If is is a string and fully formed URL, then it is parsed.
     *   If it is a string without a protocol/scheme it is assumed to be relative to `relativeTo`.
     * @param relativeTo - optional
     */
    toURL(urlOrFilename: UrlOrReference, relativeTo?: string | URL): URL;

    /**
     * Convert a string to a File URL
     * @param urlOrFilename - string or URL to convert.
     * @param relativeTo - optional
     */
    toFileURL(urlOrFilename: UrlOrFilename, relativeTo?: string | URL): URL;

    /**
     * Try to determine the base name of a URL.
     *
     * Note: this handles `data:` URLs with `filename` attribute:
     *
     * Example:
     * - `data:text/plain;charset=utf8;filename=hello.txt,Hello` would have a filename of `hello.txt`
     * - `file:///user/project/cspell.config.yaml` would have a filename of `cspell.config.yaml`
     * - `https://raw.guc.com/sss/cspell/main/cspell.schema.json` would have a filename of `cspell.schema.json`
     * @param urlOrFilename - string or URL to extract the basename from.
     */
    urlBasename(urlOrFilename: UrlOrReference): string;
    /**
     * Try to determine the directory URL of the uri.
     *
     * Example:
     * - `file:///user/local/file.txt` becomes `file:///user/local/`
     * - `file:///user/local/` becomes `file:///user/`
     *
     * @param urlOrFilename - string or URL
     */
    urlDirname(urlOrFilename: UrlOrReference): URL;

    // /**
    //  *
    //  * @param urlOrFilename
    //  * @param relativeTo -
    //  */
    // resolveUrl(urlOrFilename: UrlOrFilename, relativeTo: UrlOrFilename): URL;
}
