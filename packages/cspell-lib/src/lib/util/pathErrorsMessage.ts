import * as path from 'node:path';

import type { ResolveFileError } from './filePathErrors.js';
import { isURLLike, relativeToCwd } from './url.js';
import { groupBy, unique } from './util.js';

/**
 * One line per file, naming what uses the file, the file, and the config file, then what is wrong with it.
 * @param label - what uses the file, such as `Reporter`.
 * @param errors - the errors from resolving the paths in a config file.
 * @param source - the config file.
 */
export function pathErrorsMessage(label: string, errors: ResolveFileError[], source: string | URL): string {
    const relSource = relativeToCwd(source);
    const errorsByFile = groupBy(errors, (error) => error.filename);
    const lines = [...errorsByFile.values()].map(
        (fileErrors) =>
            `${label} "${displayFilename(fileErrors[0].rawFilename)}", referenced by "${relSource}": ${unique(fileErrors.map((error) => error.message)).join('; ')}`,
    );
    return lines.join('\n');
}

/**
 * A name that is not an absolute path or a URL is shown as written.
 */
function displayFilename(filename: string): string {
    return path.isAbsolute(filename) || isURLLike(filename) ? relativeToCwd(filename) : filename;
}
