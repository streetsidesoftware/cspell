import path, { posix, win32 } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Issue } from '@cspell/cspell-types';

interface ArtifactLocation {
    uri: string;
    uriBaseId?: string;
}

const windowsPath = /^(?:[a-z]:[\\/]|\\\\)/i;
const unpairedSurrogate = /\p{Surrogate}/u;

function getFilePath(uri: string) {
    if (windowsPath.test(uri) || !/^[a-z][a-z\d+.-]*:/i.test(uri)) return uri;
    if (!/^file:\//i.test(uri)) return undefined;

    const url = new URL(uri);
    if (url.pathname.endsWith('/')) return undefined;
    const windows = !!url.hostname || /^\/[a-z]:\//i.test(url.pathname);
    return fileURLToPath(url, { windows });
}

function pathStyle(file: string, windows: boolean) {
    if (windowsPath.test(file)) return win32;
    if (!posix.isAbsolute(file)) return undefined;
    // A leading // can also be a POSIX path. Only treat it as UNC in a Windows context.
    return windows && win32.parse(file).root.startsWith('//') ? win32 : posix;
}

export function getArtifactLocation(uri: string | undefined, root: string): ArtifactLocation | undefined {
    if (!uri || uri === 'stdin' || uri === '-') return undefined;
    // URL conversion would silently replace unpaired surrogates with U+FFFD.
    if (unpairedSurrogate.test(uri) || unpairedSurrogate.test(root)) return undefined;
    try {
        const file = getFilePath(uri);
        if (!file || file.includes('\0')) return undefined;

        const rootStyle = pathStyle(root, path === win32 || windowsPath.test(file)) ?? path;
        const paths = pathStyle(file, rootStyle === win32) ?? rootStyle;
        const absolute = paths.resolve(root, file);
        if (paths === rootStyle) {
            const relative = paths.relative(root, absolute);
            if (!relative) return undefined;
            const parts = relative.split(paths.sep);
            if (parts[0] !== '..' && !paths.isAbsolute(relative)) {
                return { uri: parts.map(encodeURIComponent).join('/'), uriBaseId: '%SRCROOT%' };
            }
        }
        return { uri: pathToFileURL(absolute, { windows: paths === win32 }).href };
    } catch {
        // Keep the issue even if its file URL cannot be decoded or its path cannot be encoded.
        return undefined;
    }
}

interface Region {
    startLine: number;
    startColumn: number;
    endColumn?: number;
}

export function getRegion(issue: Issue): Region | undefined {
    const { row, col, text, line } = issue;
    if (!Number.isSafeInteger(row) || row < 1 || !Number.isSafeInteger(col) || col < 1) return undefined;

    const region: Region = { startLine: row, startColumn: col };
    const length = issue.length ?? text.length;
    const lineBreak = /[\r\n\u2028\u2029]/;
    if (!Number.isSafeInteger(length) || length <= 0 || lineBreak.test(text)) return region;

    // A transformed word can have a different length from the original text.
    const source = line.text.slice(col - 1, col - 1 + length);
    if (source.length === length && !lineBreak.test(source)) region.endColumn = col + length;
    return region;
}
