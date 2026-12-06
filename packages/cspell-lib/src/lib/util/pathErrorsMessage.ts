import type { ResolveFileError } from './resolveFile.js';
import { relativeToCwd } from './url.js';

const pathErrorPhrases: Record<ResolveFileError['reason'], (names: string[]) => string> = {
    envNotSet: (names) => `${listEnvVariables(names)} ${names.length === 1 ? 'is' : 'are'} not set`,
    envNoAccess: (names) => `no access to ${listEnvVariables(names)}`,
};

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
            `${label} "${relativeToCwd(filename)}", referenced by "${relSource}": ${describeErrors(fileErrors)}`,
    );
    return lines.join('\n');
}

/**
 * One phrase per reason, each listing its names once.
 */
function describeErrors(errors: ResolveFileError[]): string {
    const errorsByReason = groupBy(errors, (error) => error.reason);
    const phrases = [...errorsByReason].map(([reason, reasonErrors]) =>
        pathErrorPhrases[reason]([...new Set(reasonErrors.map((error) => error.name))]),
    );
    return phrases.join('; ');
}

function listEnvVariables(names: string[]): string {
    const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(names.map((name) => `"${name}"`));
    return `environment variable${names.length === 1 ? '' : 's'} ${list}`;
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
