import { ErrorNotImplemented } from '../../lib/errors/errors.js';
import type { CSpellIO } from '../../models/CSpellIO.js';
import type {
    FileReference,
    TextFileResource,
    UrlOrFilename,
    UrlOrFilenameOrReference,
} from '../../models/FileResource.js';
import type { DirEntry, Stats } from '../../models/index.js';
import { compareStats } from '../common/stat.js';

export class CSpellIOWeb implements CSpellIO {
    readFile(_uriOrFilename: string | URL): Promise<TextFileResource> {
        throw new ErrorNotImplemented('readFile');
    }
    readDirectory(_urlOrFilename: string | URL): Promise<DirEntry[]> {
        throw new ErrorNotImplemented('readDirectory');
    }
    writeFile(_uriOrFilename: UrlOrFilenameOrReference, _content: string | ArrayBufferView): Promise<FileReference> {
        throw new ErrorNotImplemented('writeFile');
    }
    getStat(_uriOrFilename: string | URL): Promise<Stats> {
        throw new ErrorNotImplemented('getStat');
    }
    getStatSync(_uriOrFilename: string | URL): Stats {
        throw new ErrorNotImplemented('getStatSync');
    }
    compareStats(left: Stats, right: Stats): number {
        return compareStats(left, right);
    }
    toURL(_uriOrFilename: UrlOrFilenameOrReference): URL {
        throw new ErrorNotImplemented('toURL');
    }
    toFileURL(_urlOrFilename: UrlOrFilename, _relativeTo?: string | URL | undefined): URL {
        throw new ErrorNotImplemented('toFileURL');
    }
    urlBasename(_uriOrFilename: string | URL): string {
        throw new ErrorNotImplemented('uriBasename');
    }
    urlDirname(_uriOrFilename: string | URL): URL {
        throw new ErrorNotImplemented('uriDirname');
    }
}
