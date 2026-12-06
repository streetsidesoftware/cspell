import type { ResolveFileError } from './resolveFile.js';
import { relativeToCwd } from './url.js';

interface PathErrorText {
    phrase: (names: string[]) => string;
    /** What the user can do about it. It follows the message as a sentence of its own. */
    hint?: (names: string[]) => string;
}

const pathErrorTexts: Record<ResolveFileError['reason'], PathErrorText> = {
    envNotSet: { phrase: (names) => `${listEnvVariables(names)} ${names.length === 1 ? 'is' : 'are'} not set` },
    envNoAccess: {
        phrase: (names) => `no access to ${listEnvVariables(names)}`,
        hint: (names) => `Grant access with --allow-env=${names.join(',')}`,
    },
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
 * One phrase per reason, each listing its names once, then the hints.
 */
function describeErrors(errors: ResolveFileError[]): string {
    const errorsByReason = groupBy(errors, (error) => error.reason);
    const reasons = [...errorsByReason].map(([reason, reasonErrors]) => ({
        text: pathErrorTexts[reason],
        names: [...new Set(reasonErrors.map((error) => error.name))],
    }));
    const phrases = reasons.map((r) => r.text.phrase(r.names));
    const hints = reasons.flatMap((r) => (r.text.hint ? [r.text.hint(r.names)] : []));
    return [phrases.join('; '), ...hints].join('. ');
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
