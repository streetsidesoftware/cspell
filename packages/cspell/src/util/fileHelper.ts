import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import streamConsumers from 'node:stream/consumers';

import { cleanUrl, toFileDirURL, toFilePathOrHref, toFileURL, urlRelative } from '@cspell/url';
import type { BufferEncoding } from 'cspell-io';
import { getStat, readFileText as cioReadFile, toURL } from 'cspell-io';
import type { Document, SpellCheckFilePerf } from 'cspell-lib';
import { fileToDocument, isBinaryFile as isUriBinaryFile } from 'cspell-lib';

import { asyncAwait, asyncFlatten, asyncMap, asyncPipe, mergeAsyncIterables } from './async.js';
import { FileUrlAbsPrefix, FileUrlPrefix, STDIN, STDINProtocol, STDINUrlPrefix, UTF8 } from './constants.js';
import { IOError, toApplicationError, toError } from './errors.js';
import type { GlobOptions } from './glob.js';
import { globP } from './glob.js';
import { readStdin } from './stdin.js';
import { isStdinUrl, isStdinWithoutFileName, resolveStdinUrl } from './stdinUrl.js';
import { isOnHostOf } from './url.js';
import { clean } from './util.js';

export interface FileInfo {
    filename: string;
    text?: string;
    errorCode?: string;
}

export type Perf = SpellCheckFilePerf;

export function fileInfoToDocument(
    fileInfo: FileInfo,
    languageId: string | undefined,
    locale: string | undefined,
): Document {
    const { filename, text } = fileInfo;
    languageId = languageId || undefined;
    locale = locale || undefined;

    const uri = filenameToUrl(filename);

    if (uri.href.startsWith(STDINProtocol)) {
        return clean({
            uri: uri.href,
            text,
            languageId,
            locale,
        });
    }

    return fileToDocument(uri.href, text, languageId, locale);
}

export function filenameToUrl(filename: string | URL, cwd = '.'): URL {
    if (filename instanceof URL) return filename;
    const cwdURL = toFileDirURL(cwd);
    if (filename === STDIN) return new URL('stdin:///');
    if (isStdinUrl(filename)) {
        return new URL(resolveStdinUrl(filename, cwd));
    }
    return toFileURL(filename, cwdURL);
}

export function filenameToUri(filename: string, cwd?: string): URL {
    return toURL(filenameToUrl(filename, cwd));
}

export function isBinaryFile(url: URL): boolean {
    if (url.protocol.startsWith('stdin')) return false;
    return isUriBinaryFile(url);
}

export interface ReadFileInfoResult extends FileInfo {
    text: string;
}

export function resolveFilenameToUrl(filename: string | URL, cwd?: string | URL): URL {
    if (filename instanceof URL) return filename;
    if (filename === STDIN) return new URL(STDINUrlPrefix);
    if (filename.startsWith(FileUrlAbsPrefix)) return new URL(filename);
    const cwdUrl = toFileDirURL(cwd || process.cwd());
    if (filename.startsWith(FileUrlPrefix)) {
        // Possible relative file URL -- this is now allowed by the URL spec, users can enter it on the command line.
        return new URL(filename.slice(FileUrlPrefix.length), cwdUrl);
    }
    if (isStdinUrl(filename)) {
        return resolveStdinUrl(filename, cwdUrl);
    }
    return toFileURL(filename, cwdUrl);
}

export function resolveFilename(filename: string, cwd?: string): string {
    return toFilePathOrHref(resolveFilenameToUrl(filename, cwd));
}

export function readFileInfo(
    filename: string,
    encoding: BufferEncoding = UTF8,
    handleNotFound = false,
): Promise<ReadFileInfoResult> {
    filename = resolveFilename(filename);
    const pText = filename.startsWith(STDINProtocol)
        ? streamConsumers.text(process.stdin)
        : cioReadFile(filename, encoding);
    return pText.then(
        (text) => ({ text, filename }),
        (e) => {
            const error = toError(e);
            return handleNotFound && error.code === 'EISDIR'
                ? Promise.resolve({ text: '', filename, errorCode: error.code })
                : handleNotFound && error.code === 'ENOENT'
                  ? Promise.resolve({ text: '', filename, errorCode: error.code })
                  : Promise.reject(new IOError(`Error reading file: "${filename}"`, error));
        },
    );
}

export async function getFileSize(filename: string): Promise<number> {
    const s = await getStat(filename);
    if (!(s instanceof Error)) {
        return s.size;
    }

    throw s;
}

export function readFile(filename: string, encoding: BufferEncoding = UTF8): Promise<string> {
    return readFileInfo(filename, encoding).then((info) => info.text);
}

/**
 * Looks for matching glob patterns or stdin
 * @param globPatterns patterns or stdin
 */
export async function findFiles(globPatterns: string[], options: GlobOptions): Promise<string[]> {
    const stdin: string[] = [];
    const globPats = globPatterns.filter((filename) =>
        !isStdin(filename) && !filename.startsWith(FileUrlPrefix) ? true : (stdin.push(filename), false),
    );
    const globResults = globPats.length ? await globP(globPats, options) : [];
    const cwd = options.cwd || process.cwd();
    return [...stdin, ...globResults].map((filename) => resolveFilename(filename, cwd));
}

const resolveFilenames = asyncMap(resolveFilename);

/**
 * Read
 * @param listFiles - array of file paths to read that will contain a list of files. Paths contained in each
 *   file will be resolved relative to the containing file.
 * @returns - a list of files to be processed.
 */
export function readFileListFiles(listFiles: string[]): AsyncIterable<string> {
    let useStdin = false;
    const files = listFiles.filter((file) => {
        const isStdin = file === 'stdin';
        useStdin = useStdin || isStdin;
        return !isStdin;
    });
    const found = asyncPipe(
        files,
        asyncMap((file) => readFileListFile(file)),
        asyncAwait(),
        asyncFlatten(),
    );
    // Move `stdin` to the end.
    const stdin = useStdin ? readStdin() : [];
    return asyncPipe(mergeAsyncIterables(found, stdin), resolveFilenames);
}

/**
 * Read a `listFile` and return the containing file paths resolved relative to the `listFile`.
 * @param listFiles - array of file paths to read that will contain a list of files. Paths contained in each
 *   file will be resolved relative to the containing file.
 * @returns - a list of files to be processed.
 */
export async function readFileListFile(listFile: string): Promise<string[]> {
    try {
        const relTo = path.resolve(path.dirname(listFile));
        const content = await readFile(listFile);
        const lines = content
            .split('\n')
            .map((a) => a.trimEnd())
            .filter((a) => !!a)
            .map((file) => path.resolve(relTo, file));
        return lines;
    } catch (err) {
        throw toApplicationError(err, `Error reading file list from: "${listFile}"`);
    }
}

function isStdin(filename: string): boolean {
    return filename === STDIN || isStdinUrl(filename);
}

export async function isFile(filename: string): Promise<boolean> {
    if (isStdin(filename)) return true;
    try {
        const stat = await fsp.stat(filename);
        return stat.isFile();
    } catch {
        return false;
    }
}

export async function isDir(filename: string): Promise<boolean> {
    try {
        const stat = await fsp.stat(filename);
        return stat.isDirectory();
    } catch {
        return false;
    }
}

export function isNotDir(filename: string): Promise<boolean> {
    return isDir(filename).then((a) => !a);
}

/**
 * Format a file for a message:
 * - a local file inside the current folder: its relative path;
 * - any other local file: its full path;
 * - a URL: without its user name, password, query or fragment.
 */
export function toMessageFileName(file: string | URL): string {
    const url = toFileURL(file);
    return url.protocol === 'file:' ? relativeToCwd(url) : cleanUrl(url).href;
}

/**
 * Give the name to show for a file.
 *
 * - A stdin URL without a file name: `stdin`.
 * - A stdin URL, or a URL with the same protocol and host as `cwd`:
 *   - inside `cwd`: its path relative to `cwd`;
 *   - outside `cwd`: an absolute path, or its href.
 * - Any other URL: its href.
 *
 * A URL is shown without its user name, password, query or fragment.
 */
export function relativeToCwd(filename: string | URL, cwd: string | URL = process.cwd()): string {
    const urlCwd = toFileDirURL(cwd);
    const url = cleanUrl(toFileURL(filename, urlCwd));
    if (isStdinWithoutFileName(url)) return STDIN;
    if (!isStdinUrl(url) && !isOnHostOf(url, urlCwd)) return url.href;
    const rel = urlRelative(urlCwd, url);
    if (rel.startsWith('..')) return toFilePathOrHref(url);
    // `urlRelative` gives a local file's pathname when it is shorter than the relative path.
    if (rel.startsWith('/') && url.protocol === 'file:') return toFilePathOrHref(url);
    if (rel.startsWith('/') && url.protocol !== 'file:' && !isStdinUrl(url)) return url.href;
    return rel;
}
