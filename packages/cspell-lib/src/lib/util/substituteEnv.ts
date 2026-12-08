import { fileURLToPath } from 'node:url';

import { canReadEnv, getEnv } from './env.js';
import { PlaceholderError } from './PlaceholderError.js';
import { isResolverPlaceholder, resolveRelativeTo } from './resolveFile.js';
import { replaceTemplate } from './templates.js';
import { isURLLike } from './url.js';

/**
 * Replaces `${env:NAME}` in the paths of one config file while it is read, and keeps each failure.
 */
export class EnvSubstitution {
    /** The paths that failed, in the order they were replaced. */
    readonly errors: PlaceholderError[] = [];

    /**
     * @param configUrl - the config file. Only a local config file gets substitution.
     */
    constructor(readonly configUrl: URL) {}

    /**
     * @param raw - a path from the config file.
     * @returns the path with its variables replaced, or `undefined` if that failed.
     */
    substitute(raw: string): string | undefined {
        if (this.configUrl.protocol !== 'file:') return raw;
        const result = substituteEnv(raw, this.configUrl);
        if (typeof result === 'string') return result;
        this.errors.push(result);
        return undefined;
    }
}

/**
 * Replace each `${env:NAME}` in a path from a config file: all of them, or none.
 * A path written as a URL is returned as is.
 * @param raw - the path from the config file.
 * @param configUrl - where the config file is.
 * @returns the path with its variables replaced, or why that failed.
 */
function substituteEnv(raw: string, configUrl: URL): string | PlaceholderError {
    if (isURLLike(raw) || !raw.includes('${env:')) return raw;

    const notSet = new Set<string>();
    const noAccess = new Set<string>();
    let placeholders = 0;
    const substituted = replaceTemplate(raw, envValue);

    if (notSet.size || noAccess.size) return new PlaceholderError(raw, envReason(notSet, noAccess));
    if (isURLLike(substituted) && (placeholders > 1 || !raw.startsWith('${env:'))) {
        return new PlaceholderError(raw, 'a URL can only come from a single variable at the start of the path');
    }
    try {
        const url = resolveRelativeTo(substituted, configUrl);
        if (url.protocol === 'file:') fileURLToPath(url);
    } catch {
        return new PlaceholderError(raw, 'not a valid URL');
    }
    return substituted;

    function envValue(name: string): string | undefined {
        if (!name.startsWith('env:')) {
            if (isResolverPlaceholder(name)) ++placeholders;
            return undefined;
        }
        ++placeholders;
        const variable = name.slice(4);
        if (!canReadEnv(variable)) {
            noAccess.add(variable);
            return undefined;
        }
        const value = getEnv(variable);
        if (value === undefined) notSet.add(variable);
        return value;
    }
}

function envReason(notSet: Set<string>, noAccess: Set<string>): string {
    const reasons: string[] = [];
    if (notSet.size) reasons.push(`${listEnvVariables(notSet)} ${notSet.size === 1 ? 'is' : 'are'} not set`);
    if (noAccess.size) reasons.push(`no access to ${listEnvVariables(noAccess)}`);
    return reasons.join('; ');
}

function listEnvVariables(names: Set<string>): string {
    const list = new Intl.ListFormat('en', { type: 'conjunction' }).format([...names].map((name) => `"${name}"`));
    return `environment variable${names.size === 1 ? '' : 's'} ${list}`;
}
