import { urlOrReferenceToUrl } from '../lib/url/urlOrReferenceToUrl.js';
import type { CSpellIO } from '../models/CSpellIO.js';
import type { DisposableEx, UrlOrReference } from '../models/index.js';
import { getDefaultCSpellIO } from '../platform/node/CSpellIONode.js';
import { CSPELL_VFS_PROTOCOL } from '../vfs/constants.js';
import { CVFileSystem } from '../vfs/CVFileSystem.js';
import { VFSErrorUnsupportedRequest } from '../vfs/errors.js';
import type { LogEvent } from '../vfs/LogEvent.js';
import { MemFileSystemProvider } from '../vfs/MemVfsProvider.js';
import type { VFileSystem, VFileSystemCore } from '../vfs/VFileSystem.js';
import type { NextProvider, VFileSystemProvider, VirtualFS } from '../vfs/VirtualFS.js';
import { debug } from '../vfs/VirtualFS.js';
import { createDataUrlProvider } from './dataUrlProvider.js';
import {
    chopUrlAtNodeModules,
    cspellIOToFsProvider,
    CVfsDirEntry,
    rPad,
    WrappedProviderFs,
} from './WrappedProviderFs.js';

class CVirtualFS implements VirtualFS {
    private readonly providers = new Set<VFileSystemProvider>();
    private cachedFs = new Map<string, WrappedProviderFs>();
    private revCacheFs = new Map<VFileSystemProvider, Set<string>>();
    readonly fsc: Required<VFileSystemCore>;
    readonly fs: Required<VFileSystem>;
    loggingEnabled = debug;

    constructor() {
        this.fsc = fsPassThroughCore((url) => this._getFS(url));
        this.fs = new CVFileSystem(this.fsc);
    }

    enableLogging(value?: boolean | undefined): void {
        this.loggingEnabled = value ?? true;
    }

    log = console.log;
    logEvent = (event: LogEvent) => {
        if (this.loggingEnabled) {
            const id = event.traceID.toFixed(13).replaceAll(/\d{4}(?=\d)/g, '$&.');
            const msg = event.message ? `\n\t\t${event.message}` : '';
            const method = rPad(`${event.method}-${event.event}`, 16);
            this.log(`${method} ID:${id} ts:${event.ts.toFixed(13)} ${chopUrlAtNodeModules(event.url)}${msg}`);
        }
    };

    registerFileSystemProvider(...providers: VFileSystemProvider[]): DisposableEx {
        providers.forEach((provider) => this.providers.add(provider));
        this.reset();
        const dispose = () => {
            for (const provider of providers) {
                for (const key of this.revCacheFs.get(provider) || []) {
                    this.cachedFs.delete(key);
                }
                this.providers.delete(provider) && undefined;
            }
            this.reset();
        };
        return { dispose, [Symbol.dispose]: dispose };
    }

    getFS(url: URL): VFileSystem {
        return new CVFileSystem(this._getFS(url));
    }

    private _getFS(url: URL): WrappedProviderFs {
        const key = `${url.protocol}${url.hostname}`;
        const cached = this.cachedFs.get(key);
        if (cached) {
            return cached;
        }

        const fnNext = (provider: VFileSystemProvider, next: NextProvider) => {
            return (url: URL) => {
                let calledNext = false;
                const fs = provider.getFileSystem(url, (_url) => {
                    calledNext = calledNext || url === _url;
                    return next(_url);
                });
                if (fs) {
                    const s = this.revCacheFs.get(provider) || new Set<string>();
                    s.add(key);
                    this.revCacheFs.set(provider, s);
                    return fs;
                }
                if (!calledNext) {
                    return next(url);
                }
                return undefined;
            };
        };

        let next: NextProvider = (_url: URL) => undefined;

        for (const provider of this.providers) {
            next = fnNext(provider, next);
        }

        const fs = new WrappedProviderFs(next(url), this.logEvent);
        this.cachedFs.set(key, fs);
        return fs;
    }

    reset(): void {
        this.disposeOfCachedFs();
    }

    private disposeOfCachedFs(): void {
        for (const [key, fs] of [...this.cachedFs].reverse()) {
            try {
                WrappedProviderFs.disposeOf(fs);
            } catch {
                // continue - we are cleaning up.
            }
            this.cachedFs.delete(key);
        }
        this.cachedFs.clear();
        this.revCacheFs.clear();
    }

    dispose(): void {
        this.disposeOfCachedFs();
        const providers = [...this.providers].reverse();
        for (const provider of providers) {
            try {
                provider.dispose?.();
            } catch {
                // continue - we are cleaning up.
            }
        }
    }

    [Symbol.dispose](): void {
        this.dispose();
    }
}

function fsPassThroughCore(fs: (url: URL) => WrappedProviderFs): Required<VFileSystemCore> {
    function gfs(ur: UrlOrReference, name: string): VFileSystemCore {
        const url = urlOrReferenceToUrl(ur);
        const f = fs(url);
        if (!f.hasProvider)
            throw new VFSErrorUnsupportedRequest(
                name,
                url,
                ur instanceof URL ? undefined : { url: ur.url.toString(), encoding: ur.encoding },
            );
        return f;
    }
    return {
        providerInfo: { name: 'default' },
        hasProvider: true,
        stat: async (url) => gfs(url, 'stat').stat(url),
        readFile: async (url, options) => gfs(url, 'readFile').readFile(url, options),
        writeFile: async (file) => gfs(file, 'writeFile').writeFile(file),
        readDirectory: async (url) =>
            gfs(url, 'readDirectory')
                .readDirectory(url)
                .then((entries) => entries.map((e) => new CVfsDirEntry(e))),
        getCapabilities: (url) => gfs(url, 'getCapabilities').getCapabilities(url),
    };
}

export function createVirtualFS(cspellIO?: CSpellIO): VirtualFS {
    const cspell = cspellIO || getDefaultCSpellIO();
    const vfs = new CVirtualFS();
    vfs.registerFileSystemProvider(cspellIOToFsProvider(cspell));
    vfs.registerFileSystemProvider(createDataUrlProvider());
    vfs.registerFileSystemProvider(new MemFileSystemProvider(CSPELL_VFS_PROTOCOL + 'default', CSPELL_VFS_PROTOCOL));
    return vfs;
}
let defaultVirtualFs: VirtualFS | undefined = undefined;

export function getDefaultVirtualFs(): VirtualFS {
    if (!defaultVirtualFs) {
        defaultVirtualFs = createVirtualFS();
    }
    return defaultVirtualFs;
}

export function getDefaultVFileSystemCore(): VFileSystemCore {
    return getDefaultVirtualFs().fsc;
}

export function getDefaultVFileSystem(): VFileSystem {
    return getDefaultVirtualFs().fs;
}
