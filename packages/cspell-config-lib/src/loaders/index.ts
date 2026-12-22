import type { FileLoaderMiddleware } from '../FileLoader.js';
import { LoaderJavaScript } from './loaderJavaScript.js';

export function createDefaultLoaders(): FileLoaderMiddleware[] {
    return [new LoaderJavaScript()];
}
