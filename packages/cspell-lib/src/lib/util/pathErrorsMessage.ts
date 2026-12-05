import type { ResolveFileError } from './resolveFile.js';
import { ucFirst } from './text.js';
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
 * One phrase per reason, each listing its names once, then the hints.
 * @param errors - the errors from resolving the paths in a config file.
 * @param source - the config file.
 */
export function pathErrorsMessage(errors: ResolveFileError[], source: string | URL): string {
    const namesByReason = new Map<ResolveFileError['reason'], Set<string>>();
    for (const error of errors) {
        const names = namesByReason.get(error.reason) ?? new Set<string>();
        names.add(error.name);
        namesByReason.set(error.reason, names);
    }
    const reasons = [...namesByReason].map(([reason, names]) => ({ text: pathErrorTexts[reason], names: [...names] }));
    const phrases = reasons.map((r) => r.text.phrase(r.names));
    const hints = reasons.flatMap((r) => (r.text.hint ? [r.text.hint(r.names)] : []));
    return [`${ucFirst(phrases.join('; '))}, referenced from "${relativeToCwd(source)}"`, ...hints].join('. ');
}

function listEnvVariables(names: string[]): string {
    const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(names.map((name) => `"${name}"`));
    return `environment variable${names.length === 1 ? '' : 's'} ${list}`;
}
