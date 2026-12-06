import * as path from 'node:path';

import type { ResolveFileError } from './filePathErrors.js';
import { isURLLike, relativeToCwd } from './url.js';

/**
 * One line per file, naming what uses the file, the file, and the config file, then what is wrong with it.
 * @param label - what uses the file, such as `Reporter`.
 * @param errors - the errors from resolving the paths in a config file.
 * @param source - the config file.
 */
export function pathErrorsMessage(label: string, errors: ResolveFileError[], source: string | URL): string {
    const relSource = relativeToCwd(source);
    const errorsByFile = groupBy(errors, (error) => error.filename);
    const lines = [...errorsByFile].map(
        ([filename, fileErrors]) =>
            `${label} "${displayFilename(filename)}", referenced by "${relSource}": ${fileErrors.map((error) => error.message).join('; ')}`,
    );
    return lines.join('\n');
}

/**
 * A filename that is not found stays as written, which can be a package name.
 */
function displayFilename(filename: string): string {
    return path.isAbsolute(filename) || isURLLike(filename) ? relativeToCwd(filename) : filename;
}

function groupBy<T, K>(items: T[], keyOf: (item: T) => K): Map<K, T[]> {
    const groups = new Map<K, T[]>();
    for (const item of items) {
        const key = keyOf(item);
        const group = groups.get(key) ?? [];
        group.push(item);
        groups.set(key, group);
    }
    return groups;
}
