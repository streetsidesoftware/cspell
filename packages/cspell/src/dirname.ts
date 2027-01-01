import { fileURLToPath } from 'node:url';

declare const __dirname: string;

let _dirname: string;

try {
    if (typeof import.meta.url !== 'string') throw new TypeError('assert');
    _dirname = fileURLToPath(new URL('.', import.meta.url));
} catch {
    _dirname = __dirname;
}

export const pkgDir: string = _dirname;
