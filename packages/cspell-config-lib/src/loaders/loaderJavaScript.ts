import { extname } from 'node:path/posix';

import type { CSpellConfigFile } from '../CSpellConfigFile.js';
import { CSpellConfigFileJavaScript } from '../CSpellConfigFile/CSpellConfigFileJavaScript.js';
import type { FileLoaderMiddleware, LoaderNext, LoadRequest } from '../FileLoader.js';

type Log = typeof console.log;

const _debug = false;
const _log: Log = _debug ? console.warn.bind(console) : () => undefined;

async function importJavaScript(url: URL, hashSuffix: number | string): Promise<CSpellConfigFileJavaScript> {
    try {
        const _url = new URL(url.href);
        _url.hash = `${_url.hash};loaderSuffix=${hashSuffix}`;
        _log('importJavaScript: %o', { url: _url.href });
        let result = await import(_url.href);
        result = result.default ?? result;
        // It is possible to have a nested `default` when using a TypeScript loader.
        result = result.default ?? result;
        const settingsOrFunction = await result;
        const settings = typeof settingsOrFunction === 'function' ? await settingsOrFunction() : settingsOrFunction;
        return new CSpellConfigFileJavaScript(url, settings);
    } catch (e) {
        _log('importJavaScript Error: %o', { url: url.href, error: e, hashSuffix });
        throw e;
    } finally {
        _log('importJavaScript Done: %o', { url: url.href, hashSuffix });
    }
}

/** The last suffix given out. Node.js imports a file again only when its suffix is new in the process. */
let lastHashSuffix = 0;

/**
 * Imports JavaScript and TypeScript config files.
 *
 * Each loader imports a file once, until it is reset. It never gets a file imported by another loader, which can be
 * out of date.
 */
export class LoaderJavaScript implements FileLoaderMiddleware {
    private hashSuffix = ++lastHashSuffix;

    async _load(req: LoadRequest, next: LoaderNext): Promise<CSpellConfigFile> {
        const { url } = req;
        const ext = extname(url.pathname).toLowerCase();

        switch (ext) {
            case '.js':
            case '.cjs':
            case '.mjs':
            case '.ts':
            case '.cts':
            case '.mts': {
                return importJavaScript(url, this.hashSuffix);
            }
        }
        return next(req);
    }

    load = this._load.bind(this);

    reset(): void {
        this.hashSuffix = ++lastHashSuffix;
    }
}
