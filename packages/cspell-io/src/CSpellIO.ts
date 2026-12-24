import { isBinaryEncoding } from './common/encode-decode.js';
import type { BufferEncoding } from './models/BufferEncoding.js';
import type { FileReference, TextFileResource, UrlOrFilename, UrlOrReference } from './models/FileResource.js';
import type { DirEntry, Stats } from './models/index.js';

export interface ReadFileOptions {
    signal?: AbortSignal;
    encoding?: BufferEncoding;
    /**
     * Decompress the content if it is gzip compressed.
     *
     * Set it to `false` to get the content as it is stored.
     *
     * The default is `true`, except with the encodings `base64`, `base64url`, and `hex`. They show the bytes of the file
     * as it is stored.
     *
     * @default true
     */
    decompress?: boolean | undefined;
}

export type ReadFileOptionsOrEncoding = ReadFileOptions | BufferEncoding;

export interface CSpellIO {
    /**
     * Read a file
     * @param urlOrFilename - uri of the file to read
     * @param options - optional options for reading the file.
     * @returns A TextFileResource.
     */
    readFile(urlOrFilename: UrlOrReference, options?: ReadFileOptionsOrEncoding): Promise<TextFileResource>;
    /**
     * Read a file in Sync mode.
     * Note: `http` requests will fail.
     * @param urlOrFilename - uri of the file to read
     * @param encoding - optional encoding.
     * @returns A TextFileResource.
     * @deprecated Use `readFile` instead.
     */
    readFileSync(urlOrFilename: UrlOrReference, encoding?: BufferEncoding): TextFileResource;
    /**
     * Write content to a file using utf-8 encoding.
     * It will fail to write to non-file uris.
     * @param urlOrFilename - uri
     * @param content - string to write.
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

export function toReadFileOptions(options?: ReadFileOptionsOrEncoding): ReadFileOptions | undefined {
    if (!options) return options;
    if (typeof options === 'string') {
        return { encoding: options };
    }
    return options;
}

export function shouldDecompress(options: ReadFileOptions | undefined): boolean {
    return options?.decompress ?? !isBinaryEncoding(options?.encoding);
}
