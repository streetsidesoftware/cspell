/* eslint-disable unicorn/text-encoding-identifier-case */
import type { Dirent, Stats as FsStats } from 'node:fs';
import { promises as fs, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

import type { Dispatcher, ServiceBus } from '@cspell/cspell-service-bus';
import { createResponse, createResponseFail, isServiceResponseSuccess } from '@cspell/cspell-service-bus';

import type { BufferEncoding } from '../../common/BufferEncoding.js';
import { decodeToString, encodeString, isBinaryEncoding, isGZipped } from '../../common/encode-decode.js';
import { CFileResource } from '../../common/index.js';
import { arrayBufferViewToBuffer } from '../../common/nodeBuffer.js';
import { assert } from '../../errors/assert.js';
import { toError } from '../../errors/index.js';
import type { DirEntry, FileReference, Stats } from '../../models/index.js';
import { FileType } from '../../models/index.js';
import { decodeDataUrl, guessMimeType, toDataUrl } from '../../node/dataUrl.js';
import { fetchURL } from '../../node/file/fetch.js';
import { getStatHttp } from '../../node/file/stat.js';
import { urlBasename } from '../../node/file/url.js';
import { RequestFsReadFile, RequestFsStat, RequestFsStatSync, RequestFsWriteFile } from '../../requests/index.js';
import { RequestFsReadDirectory } from '../../requests/RequestFsReadDirectory.js';
import type { TArrayBufferView } from '../../types.js';

const isGzFileRegExp = /\.gz($|[?#])/;

function isGzFile(url: URL | string): boolean {
    return isGzFileRegExp.test(typeof url === 'string' ? url : url.pathname);
}

const pGzip = promisify(gzip);

/*
 * NOTE: fileURLToPath is used because of yarn bug https://github.com/yarnpkg/berry/issues/899
 */

/**
 * Handle Binary File Reads
 */
const handleRequestFsReadFile = RequestFsReadFile.createRequestHandler(
    ({ params }) => {
        const baseFilename = urlBasename(params.url);
        return createResponse(
            readLocalFile(params.url).then((content) =>
                CFileResource.from(params.url, content, params.encoding, baseFilename),
            ),
        );
    },
    undefined,
    'Node: Read Binary File.',
);

/**
 * A URL that isn't a valid local path rejects, like a file that can't be read, instead of throwing.
 */
async function readLocalFile(url: URL) {
    return fs.readFile(fileURLToPath(url));
}

/**
 * Handle Binary File Reads
 */
const handleRequestFsReadDirectory = RequestFsReadDirectory.createRequestHandler(
    ({ params }) => {
        return createResponse(
            fs
                .readdir(fileURLToPath(params.url), { withFileTypes: true })
                .then((entries) => direntToDirEntries(params.url, entries)),
        );
    },
    undefined,
    'Node: Read Directory.',
);

const supportedFetchProtocols: Record<string, true | undefined> = { 'http:': true, 'https:': true };

/**
 * Handle fetching a file from http
 */
const handleRequestFsReadFileHttp = RequestFsReadFile.createRequestHandler(
    (req: RequestFsReadFile, next) => {
        const { url, signal, encoding } = req.params;
        if (!(url.protocol in supportedFetchProtocols)) return next(req);
        return createResponse(fetchURL(url, signal).then((content) => CFileResource.from({ url, encoding, content })));
    },
    undefined,
    'Node: Read Http(s) file.',
);

/**
 * Handle decoding a data url
 */
const handleRequestFsReadFileData = RequestFsReadFile.createRequestHandler(
    (req: RequestFsReadFile, next) => {
        const { url, encoding } = req.params;
        if (url.protocol !== 'data:') return next(req);
        const { data } = decodeDataUrl(url);
        return createResponse(Promise.resolve(CFileResource.from({ url, content: data, encoding })));
    },
    undefined,
    'Node: Read data: urls.',
);

/**
 * Handle fs:stat
 */
const handleRequestFsStat = RequestFsStat.createRequestHandler(
    ({ params }) => createResponse(toPromiseStats(fs.stat(fileURLToPath(params.url)))),
    undefined,
    'Node: fs.stat.',
);

function toStats(stat: FsStats): Stats {
    return {
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        fileType: toFileType(stat),
    };
}

function toPromiseStats(pStat: Promise<FsStats>): Promise<Stats> {
    return pStat.then(toStats);
}

/**
 * Handle fs:statSync
 */
const handleRequestFsStatSync = RequestFsStatSync.createRequestHandler(
    (req) => {
        const { params } = req;
        try {
            return createResponse(statSync(fileURLToPath(params.url)));
        } catch (e) {
            return createResponseFail(req, toError(e));
        }
    },
    undefined,
    'Node: fs.stat.',
);

/**
 * Handle deflating gzip data
 */
const handleRequestFsStatHttp = RequestFsStat.createRequestHandler(
    (req, next) => {
        const { url } = req.params;
        if (!(url.protocol in supportedFetchProtocols)) return next(req);
        return createResponse(getStatHttp(url));
    },
    undefined,
    'Node: http get stat',
);

/**
 * Handle fs:writeFile
 */
const handleRequestFsWriteFile = RequestFsWriteFile.createRequestHandler(
    ({ params }) => createResponse(writeFile(params, params.content)),
    undefined,
    'Node: fs.writeFile',
);

async function writeFile(fileRef: FileReference, content: string | TArrayBufferView): Promise<FileReference> {
    const { url, encoding, baseFilename } = fileRef;
    await fs.writeFile(fileURLToPath(url), encodeContent(fileRef, content));
    return { url, encoding, baseFilename };
}

/**
 * Handle fs:writeFile to a `data:` URL
 *
 * It compresses the content itself, because the encoding has to be undone before compressing.
 */
const handleRequestFsWriteFileDataUrl = RequestFsWriteFile.createRequestHandler(
    (req, next) => {
        if (req.params.url.protocol !== 'data:') return next(req);
        return createResponse(writeDataUrl(req.params, req.params.content));
    },
    undefined,
    'Node: fs.writeFile DataUrl',
);

async function writeDataUrl(fileRef: FileReference, source: string | TArrayBufferView): Promise<FileReference> {
    const { content, encoding } = toTextOrData(source, fileRef.encoding);
    const gz = isGZipped(content);
    const baseFilename = fileRef.baseFilename || 'file.txt' + (gz ? '.gz' : '');
    const mediaType = guessMimeType(baseFilename)?.mimeType || 'text/plain';
    const data = isGzFile(baseFilename) && !gz ? await compress(content) : content;
    return { url: toDataUrl(data, mediaType, [['filename', baseFilename]]), baseFilename, encoding };
}

function compress(content: string | TArrayBufferView): Promise<Buffer<ArrayBuffer>> {
    return pGzip(typeof content === 'string' ? content : arrayBufferViewToBuffer(content));
}

/**
 * Undo the encoding of the content, to get a string if it is text, or bytes if it is data.
 *
 * Bytes without an encoding are data. Compressed content is returned as it is, with its encoding.
 *
 * @returns the content, and the encoding needed to read it after it is stored in a `data:` URL.
 */
function toTextOrData(
    content: string | TArrayBufferView,
    encoding: BufferEncoding | undefined,
): { content: string | TArrayBufferView; encoding: BufferEncoding | undefined } {
    if (isGZipped(content)) return { content, encoding };
    if (isBinaryEncoding(encoding)) {
        const encoded = typeof content === 'string' ? content : decodeToString(content);
        return { content: encodeString(encoded, encoding), encoding: undefined };
    }
    if (typeof content === 'string') return { content, encoding: 'utf-8' };
    if (!encoding) return { content, encoding };
    return { content: decodeToString(content, encoding), encoding: 'utf-8' };
}

/**
 * Handle fs:writeFile compressed
 */
const handleRequestFsWriteFileGz = RequestFsWriteFile.createRequestHandler(
    (req, next, dispatcher) => {
        const fileResource = req.params;
        if (!isGzFile(fileResource.url) && (!fileResource.baseFilename || !isGzFile(fileResource.baseFilename))) {
            return next(req);
        }
        if (typeof fileResource.content !== 'string' && isGZipped(fileResource.content)) {
            // Already compressed.
            return next(req);
        }

        return createResponse(compressAndChainWriteRequest(dispatcher, fileResource, fileResource.content));
    },
    undefined,
    'Node: fs.writeFile compressed',
);

async function compressAndChainWriteRequest(
    dispatcher: Dispatcher,
    fileRef: FileReference,
    content: string | TArrayBufferView,
): Promise<FileReference> {
    const buf = await pGzip(encodeContent(fileRef, content));
    const res = dispatcher.dispatch(RequestFsWriteFile.create({ ...fileRef, content: buf }));
    assert(isServiceResponseSuccess(res));
    return res.value;
}

export function registerHandlers(serviceBus: ServiceBus): void {
    /**
     * Handlers are in order of low to high level
     * Order is VERY important.
     */
    const handlers = [
        handleRequestFsReadFile,
        handleRequestFsWriteFile,
        handleRequestFsWriteFileGz,
        handleRequestFsWriteFileDataUrl,
        handleRequestFsReadFileHttp,
        handleRequestFsReadFileData,
        handleRequestFsReadDirectory,
        handleRequestFsStatSync,
        handleRequestFsStat,
        handleRequestFsStatHttp,
    ];

    handlers.forEach((handler) => serviceBus.addHandler(handler));
}

/**
 * Encode a string for storing, in the encoding of the file reference. Bytes are returned as they are.
 *
 * A string in `base64`, `base64url`, or `hex` is already encoded, so its characters are stored.
 */
function encodeContent(ref: FileReference, content: string | TArrayBufferView): Buffer {
    if (typeof content !== 'string') return arrayBufferViewToBuffer(content);
    const encoding = isBinaryEncoding(ref.encoding) ? undefined : ref.encoding;
    return arrayBufferViewToBuffer(encodeString(content, encoding));
}

function mapperDirentToDirEntry(dir: URL): (dirent: Dirent) => DirEntry {
    return (dirent) => direntToDirEntry(dir, dirent);
}

function direntToDirEntries(dir: URL, dirent: Dirent[]): DirEntry[] {
    return dirent.map(mapperDirentToDirEntry(dir));
}

function direntToDirEntry(dir: URL, dirent: Dirent): DirEntry {
    return {
        name: dirent.name,
        dir,
        fileType: toFileType(dirent),
    };
}

function toFileType(statLike: { isFile(): boolean; isDirectory(): boolean; isSymbolicLink(): boolean }): FileType {
    const t = statLike.isFile() ? FileType.File : statLike.isDirectory() ? FileType.Directory : FileType.Unknown;
    return statLike.isSymbolicLink() ? t | FileType.SymbolicLink : t;
}
