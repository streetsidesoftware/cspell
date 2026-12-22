import assert from 'node:assert';
import { fileURLToPath } from 'node:url';

import { canReadEnv, getEnv } from '@streetsidesoftware/env-toolkit';

import type { VFileSystem } from '../fileSystem.js';
import type { PlaceholderIssue } from './FilePathError.js';
import { FilePathError, PlaceholderSubstitutionError } from './FilePathError.js';
import {
    hasEnvPlaceholder,
    hasPlaceholder,
    isOnlyLeadingEnvPlaceholder,
    replaceEnvPlaceholders,
} from './placeholders.js';
import { resolveRelativeTo } from './resolveFile.js';
import { cleanUrl, isURLLike } from './url.js';

const envOnlyInLocalConfig = 'environment variables are only allowed in a local config file';
const envNotInUrlPath = 'environment variables are not allowed in a path written as a URL';
const placeholderInUrl = 'placeholders are not allowed inside a URL';
const notValidUrl = 'not a valid URL';
const notFound = 'not found';

/**
 * Replaces `${env:NAME}` in the paths of one config file while it is read, and keeps each failure.
 */
export class EnvSubstitution {
    /** The paths that failed, in the order they were replaced. */
    readonly errors: FilePathError[] = [];
    /** The local files that replaced paths name, by raw path. */
    readonly #files = new Map<string, URL>();

    /**
     * @param configUrl - the config file. Only a local config file gets substitution.
     * @param enabled - whether `${env:NAME}` is replaced.
     */
    constructor(
        readonly configUrl: URL,
        readonly enabled: boolean,
    ) {}

    /**
     * Whether the path holds `${env:NAME}` while substitution is disabled. Such a path counts as not found, and must not
     * be looked up.
     * @param raw - a path from the config file.
     */
    isNotReplaced(raw: string): boolean {
        return !this.enabled && hasEnvPlaceholder(raw);
    }

    /**
     * Replace the variables in a path. Check `isNotReplaced` first.
     * @param raw - a path from the config file.
     * @returns the path with its variables replaced, or `undefined` if that failed.
     */
    substitute(raw: string): string | undefined {
        assert(!this.isNotReplaced(raw), 'Substitution is disabled');
        const result = substituteEnv(raw, this.configUrl);
        if (typeof result === 'string') return result;
        this.errors.push(result);
        return undefined;
    }

    /**
     * Record a local file that a replaced path names. `checkFiles` reports it if it doesn't exist.
     * @param raw - the path from the config file.
     * @param url - the local file it resolves to.
     */
    requireFile(raw: string, url: URL): void {
        this.#files.set(raw, cleanUrl(url));
    }

    /**
     * Report each recorded file that doesn't exist, by its raw path.
     * @param fs - the file system to look in.
     */
    async checkFiles(fs: VFileSystem): Promise<void> {
        const files = [...this.#files];
        const found = await Promise.all(files.map(([, url]) => isFile(fs, url)));
        files.forEach(([raw], i) => {
            if (!found[i]) this.errors.push(new FilePathError(raw, notFound));
        });
    }
}

async function isFile(fs: VFileSystem, url: URL): Promise<boolean> {
    try {
        return (await fs.stat(url)).isFile();
    } catch {
        return false;
    }
}

/**
 * A path that gets no substitution can't hold `${env:NAME}`.
 * @param raw - the path.
 * @returns why the path can't be used, if it holds `${env:NAME}`.
 */
export function checkNoEnv(raw: string): FilePathError | undefined {
    return hasEnvPlaceholder(raw) ? new FilePathError(raw, envOnlyInLocalConfig) : undefined;
}

/**
 * Replace each `${env:NAME}` in a path from a config file: all of them, or none.
 * A path written as a URL, or in a config file that isn't local, can't hold `${env:NAME}`.
 * @param raw - the path from the config file.
 * @param configUrl - where the config file is.
 * @returns the path with its variables replaced, or why that failed.
 */
function substituteEnv(raw: string, configUrl: URL): string | FilePathError {
    if (!hasEnvPlaceholder(raw)) return raw;
    if (configUrl.protocol !== 'file:') return new FilePathError(raw, envOnlyInLocalConfig);
    if (isURLLike(raw)) return new FilePathError(raw, envNotInUrlPath);

    const issues = new Map<string, PlaceholderIssue>();
    const substituted = replaceEnvPlaceholders(raw, envValue);

    if (issues.size) return new PlaceholderSubstitutionError(raw, [...issues.values()]);
    if (isURLLike(substituted) && (!isOnlyLeadingEnvPlaceholder(raw) || hasPlaceholder(substituted))) {
        return new FilePathError(raw, placeholderInUrl);
    }
    if (!isValidPath(substituted, configUrl)) return new FilePathError(raw, notValidUrl);
    return substituted;

    function envValue(variable: string): string | undefined {
        const value = getEnv(variable);
        if (value !== undefined) return value;
        const issue = canReadEnv(variable) ? 'notSet' : 'noAccess';
        issues.set(variable, { name: variable, issue });
        return undefined;
    }
}

/**
 * @returns `true` if the path resolves to a URL, and a `file:` URL to a local path.
 */
function isValidPath(path: string, configUrl: URL): boolean {
    try {
        const url = resolveRelativeTo(path, configUrl);
        if (url.protocol === 'file:') fileURLToPath(url);
        return true;
    } catch {
        return false;
    }
}
