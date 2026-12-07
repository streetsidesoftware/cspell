import type { ResolveFileError } from './filePathErrors.js';
import { relativeToCwd } from './url.js';

/**
 * One line per error, naming what uses the file, the file, and the config file, then what is wrong with it.
 * @param label - what uses the file, such as `Reporter`.
 * @param errors - the errors from resolving the paths in a config file.
 * @param source - the config file.
 */
export function pathErrorsMessage(label: string, errors: ResolveFileError[], source: string | URL): string {
    const relSource = relativeToCwd(source);
    return errors
        .map((error) => `${label} "${error.rawFilename}", referenced by "${relSource}": ${error.message}`)
        .join('\n');
}
