import { isServiceResponseSuccess, ServiceBus } from '@cspell/cspell-service-bus';

import { CFileResource } from '../../common/CFileResource.js';
import { ErrorNotImplemented } from '../../lib/errors/errors.js';
import { isFileReference, toFileReference } from '../../lib/file-reference/CFileReference.js';
import { toFileURL, toURL, urlBasename, urlDirname } from '../../lib/url/url.js';
import type { CSpellIO } from '../../models/CSpellIO.js';
import type {
    DirEntry,
    FileReference,
    ReadFileOptionsOrEncoding,
    Stats,
    TextFileResource,
    UrlOrFilenameOrReference,
} from '../../models/index.js';
import { toFileResourceRequest } from '../common/FileResourceRequest.js';
import { toReadFileOptions } from '../common/readFileOptions.js';
import { compareStats } from '../common/stat.js';
import { registerHandlers } from './handlers/file.js';
import { RequestFsReadFile, RequestFsStat, RequestFsStatSync, RequestFsWriteFile } from './requests/index.js';
import { RequestFsReadDirectory } from './requests/RequestFsReadDirectory.js';

let defaultCSpellIONode: CSpellIO | undefined = undefined;

export class CSpellIONode implements CSpellIO {
    constructor(readonly serviceBus: ServiceBus = new ServiceBus()) {
        registerHandlers(serviceBus);
    }

    readFile(urlOrFilename: UrlOrFilenameOrReference, options?: ReadFileOptionsOrEncoding): Promise<TextFileResource> {
        const readOptions = toReadFileOptions(options);
        const ref = toFileResourceRequest(urlOrFilename, readOptions?.encoding, readOptions?.signal);
        const res = this.serviceBus.dispatch(RequestFsReadFile.create(ref));
        if (!isServiceResponseSuccess(res)) {
            throw genError(res.error, 'readFile');
        }
        return res.value;
    }
    readDirectory(urlOrFilename: string | URL): Promise<DirEntry[]> {
        const ref = toFileReference(urlOrFilename);
        const res = this.serviceBus.dispatch(RequestFsReadDirectory.create(ref));
        if (!isServiceResponseSuccess(res)) {
            throw genError(res.error, 'readDirectory');
        }
        return res.value;
    }
    writeFile(
        urlOrFilename: UrlOrFilenameOrReference,
        content: string | Uint8Array<ArrayBuffer>,
    ): Promise<FileReference> {
        const ref = toFileReference(urlOrFilename);
        const fileResource = CFileResource.from(ref, content);
        const res = this.serviceBus.dispatch(RequestFsWriteFile.create(fileResource));
        if (!isServiceResponseSuccess(res)) {
            throw genError(res.error, 'writeFile');
        }
        return res.value;
    }
    getStat(urlOrFilename: UrlOrFilenameOrReference): Promise<Stats> {
        const ref = toFileReference(urlOrFilename);
        const res = this.serviceBus.dispatch(RequestFsStat.create(ref));
        if (!isServiceResponseSuccess(res)) {
            throw genError(res.error, 'getStat');
        }
        return res.value;
    }
    getStatSync(urlOrFilename: UrlOrFilenameOrReference): Stats {
        const ref = toFileReference(urlOrFilename);
        const res = this.serviceBus.dispatch(RequestFsStatSync.create(ref));
        if (!isServiceResponseSuccess(res)) {
            throw genError(res.error, 'getStatSync');
        }
        return res.value;
    }
    compareStats(left: Stats, right: Stats): number {
        return compareStats(left, right);
    }
    toURL(urlOrFilename: UrlOrFilenameOrReference, relativeTo?: string | URL): URL {
        if (isFileReference(urlOrFilename)) return urlOrFilename.url;
        return toURL(urlOrFilename, relativeTo);
    }
    toFileURL(urlOrFilename: UrlOrFilenameOrReference, relativeTo?: string | URL): URL {
        if (isFileReference(urlOrFilename)) return urlOrFilename.url;
        return toFileURL(urlOrFilename, relativeTo);
    }
    urlBasename(urlOrFilename: UrlOrFilenameOrReference): string {
        return urlBasename(this.toURL(urlOrFilename));
    }
    urlDirname(urlOrFilename: UrlOrFilenameOrReference): URL {
        return urlDirname(this.toURL(urlOrFilename));
    }
}

function genError(err: Error | undefined, alt: string): Error {
    return err || new ErrorNotImplemented(alt);
}

export function getDefaultCSpellIO(): CSpellIO {
    if (defaultCSpellIONode) return defaultCSpellIONode;

    const cspellIO = new CSpellIONode();

    defaultCSpellIONode = cspellIO;

    return cspellIO;
}
