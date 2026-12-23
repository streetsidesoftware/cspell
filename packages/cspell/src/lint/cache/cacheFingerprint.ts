import path from 'node:path';

import { isUrlLike, toFilePathOrHref } from '@cspell/url';

import type { ConfigTrustLevel } from '../../options.js';

/**
 * The options of a run that change a file's result.
 */
export interface FingerprintOptions {
    languageId?: string;
    locale?: string;
    report?: string | undefined;
    showSuggestions?: boolean;
    validateDirectives?: boolean;
    stopConfigSearchAt?: readonly URL[] | undefined;
    /** The config files loaded at startup, in merge order, since the order changes the merged settings. */
    configUrls?: readonly URL[] | undefined;
    /** Whether the run searches for config files near each file. */
    configSearch?: boolean;
    /** Whether the run loads cspell's default configuration. */
    defaultConfiguration?: boolean;
    /** Whether a config file with no version and no globRoot takes the root as its glob root. */
    legacyGlobBehavior?: boolean | undefined;
    /** Whether `${env:NAME}` is replaced in config files. */
    envSubstitution?: boolean | undefined;
    /** Which config files can run code. */
    trustLevel?: ConfigTrustLevel | undefined;
    dictionary?: string[] | undefined;
    disableDictionary?: string[] | undefined;
    forceCheck?: boolean;
    maxFileSize?: string | undefined;
}

/**
 * The cache's context tag for a run, so a cached result is only reused by a run with the same options.
 * `undefined` when none are set.
 */
export function calcCacheFingerprint(options: FingerprintOptions, root: string): string | undefined {
    const f = options;
    const values = {
        languageId: f.languageId || undefined,
        locale: f.locale || undefined,
        report: f.report || undefined,
        showSuggestions: f.showSuggestions || undefined,
        validateDirectives: f.validateDirectives,
        stopConfigSearchAt: f.stopConfigSearchAt?.length ? relativeStopFolders(f.stopConfigSearchAt, root) : undefined,
        config: f.configUrls?.length ? f.configUrls.map((url) => relativeConfigPath(url, root)) : undefined,
        configSearch: f.configSearch && undefined,
        defaultConfiguration: f.defaultConfiguration && undefined,
        legacyGlobBehavior: f.legacyGlobBehavior,
        envSubstitution: f.envSubstitution && undefined,
        trustLevel: f.trustLevel === 'full' ? undefined : f.trustLevel,
        dictionary: f.dictionary?.length ? f.dictionary : undefined,
        disableDictionary: f.disableDictionary?.length ? f.disableDictionary : undefined,
        forceCheck: f.forceCheck || undefined,
        maxFileSize: f.maxFileSize || undefined,
    };
    const json = JSON.stringify(values);
    return json === '{}' ? undefined : json;
}

function relativeStopFolders(folders: readonly URL[], root: string): string[] {
    return folders.map((folder) => relativeToRoot(toFilePathOrHref(folder), root)).sort();
}

function relativeConfigPath(url: URL, root: string): string {
    const filePath = toFilePathOrHref(url);
    return isUrlLike(filePath) ? filePath : relativeToRoot(filePath, root);
}

/**
 * Relative to the root with `/` separators, so a shared cache matches on another machine.
 */
function relativeToRoot(file: string, root: string): string {
    return path.relative(root, file).split(path.sep).join('/') || '.';
}
