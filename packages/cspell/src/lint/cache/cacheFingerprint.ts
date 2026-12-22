import path from 'node:path';

import { isUrlLike, toFilePathOrHref } from '@cspell/url';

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
    /** Whether `${env:NAME}` is replaced in the paths of config files. */
    envSubstitution?: boolean | undefined;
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
    const {
        languageId,
        locale,
        report,
        showSuggestions,
        validateDirectives,
        stopConfigSearchAt,
        configUrls,
        configSearch,
        defaultConfiguration,
        legacyGlobBehavior,
        envSubstitution,
        dictionary,
        disableDictionary,
        forceCheck,
        maxFileSize,
    } = options;
    const values = {
        languageId: languageId || undefined,
        locale: locale || undefined,
        report: report || undefined,
        showSuggestions,
        validateDirectives,
        stopConfigSearchAt: stopConfigSearchAt?.length ? relativeStopFolders(stopConfigSearchAt, root) : undefined,
        config: configUrls?.length ? configUrls.map((url) => relativeConfigPath(url, root)) : undefined,
        configSearch: configSearch === false ? false : undefined,
        defaultConfiguration: defaultConfiguration === false ? false : undefined,
        legacyGlobBehavior,
        envSubstitution: envSubstitution === false ? false : undefined,
        dictionary: dictionary?.length ? dictionary : undefined,
        disableDictionary: disableDictionary?.length ? disableDictionary : undefined,
        forceCheck: forceCheck || undefined,
        maxFileSize: maxFileSize || undefined,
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
