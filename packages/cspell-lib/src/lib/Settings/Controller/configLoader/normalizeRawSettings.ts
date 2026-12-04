import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

import type {
    CSpellUserSettings,
    DictionaryDefinition,
    GlobDef,
    LanguageSetting,
    ReporterSettings,
} from '@cspell/cspell-types';

import type { EnvVariableIssue } from '../../../util/resolveFile.js';
import { resolveFile } from '../../../util/resolveFile.js';
import type { OptionalOrUndefined, RemoveUndefined } from '../../../util/types.js';
import { resolveFileWithURL, toFilePathOrHref } from '../../../util/url.js';
import * as util from '../../../util/util.js';
import { dictionaryDefEnvIssues, mapDictDefsToInternal } from '../../internal/index.js';
import { toGlobDef } from './toGlobDef.js';

interface NormalizableFields {
    version?: string | number;
    import?: string | string[];
}

export function normalizeRawConfig(config: CSpellUserSettings | NormalizableFields): void {
    if (typeof config.version === 'number') {
        config.version = config.version.toString();
    }

    if (config.import) {
        config.import = normalizeImport(config.import);
    }
}

type NormalizeDictionaryDefsParams = OptionalOrUndefined<
    Pick<CSpellUserSettings, 'dictionaryDefinitions' | 'languageSettings'>
>;

export function normalizeDictionaryDefs(
    settings: NormalizeDictionaryDefsParams,
    settingsFileUrl: URL,
): RemoveUndefined<NormalizeDictionaryDefsParams> {
    const dictionaryDefinitions = mapDictDefsToInternal(settings.dictionaryDefinitions, settingsFileUrl);
    const languageSettings = settings.languageSettings?.map((langSetting) =>
        util.clean({
            ...langSetting,
            dictionaryDefinitions: mapDictDefsToInternal(langSetting.dictionaryDefinitions, settingsFileUrl),
        }),
    );

    return util.clean({
        dictionaryDefinitions,
        languageSettings,
    });
}
interface SettingsWithDictionaryDefs {
    dictionaryDefinitions?: DictionaryDefinition[] | undefined;
    languageSettings?: SettingsWithDictionaryDefs[] | undefined;
    overrides?: SettingsWithDictionaryDefs[] | undefined;
}

/**
 * The `${env:NAME}` references that normalized dictionary definitions could not fill in, including the definitions
 * in `languageSettings` and `overrides`.
 */
export function* dictionaryEnvIssues(settings: SettingsWithDictionaryDefs): Iterable<EnvVariableIssue> {
    for (const def of settings.dictionaryDefinitions ?? []) {
        yield* dictionaryDefEnvIssues(def);
    }
    for (const languageSetting of settings.languageSettings ?? []) {
        yield* dictionaryEnvIssues(languageSetting);
    }
    for (const override of settings.overrides ?? []) {
        yield* dictionaryEnvIssues(override);
    }
}

type NormalizeOverrides = Pick<CSpellUserSettings, 'globRoot' | 'overrides'>;
type NormalizeOverridesResult = Pick<CSpellUserSettings, 'overrides'>;
export function normalizeOverrides(settings: NormalizeOverrides, pathToSettingsFile: URL): NormalizeOverridesResult {
    const { globRoot = toFilePathOrHref(new URL('.', pathToSettingsFile)) } = settings;
    const overrides = settings.overrides?.map((override) => {
        const filename = toGlobDef(override.filename, globRoot, toFilePathOrHref(pathToSettingsFile));
        const { dictionaryDefinitions, languageSettings } = normalizeDictionaryDefs(override, pathToSettingsFile);
        return util.clean({
            ...override,
            filename,
            dictionaryDefinitions,
            languageSettings: normalizeLanguageSettings(languageSettings),
        });
    });

    return overrides ? { overrides } : {};
}
type NormalizeReporters = Pick<CSpellUserSettings, 'reporters'>;
interface NormalizedReporters extends NormalizeReporters {
    /**
     * The `${env:NAME}` references in reporter names that could not be filled in. Those reporters are left out.
     */
    envIssues?: EnvVariableIssue[];
}
export async function normalizeReporters(
    settings: NormalizeReporters,
    pathToSettingsFile: URL,
): Promise<NormalizedReporters> {
    if (settings.reporters === undefined) return {};

    // Indexed by reporter, so the issues keep the order of the reporters.
    const envIssuesByReporter: EnvVariableIssue[][] = [];

    async function resolve(s: string, index: number): Promise<string | undefined> {
        if (s === 'default') return s;
        const r = await resolveFile(s, pathToSettingsFile);
        if (r.envIssues) {
            envIssuesByReporter[index] = r.envIssues;
            return undefined;
        }
        if (!r.found) {
            // console.warn('Not found: %o', { filename: s, relativeTo: pathToSettingsFile.href });
            throw new Error(`Not found: "${s}"`);
        }
        return r.filename;
    }

    async function resolveReporter(s: ReporterSettings, index: number): Promise<ReporterSettings | undefined> {
        if (typeof s === 'string') {
            return resolve(s, index);
        }
        if (!Array.isArray(s) || typeof s[0] !== 'string') throw new TypeError('Invalid Reporter');
        // Preserve the shape of Reporter Setting while resolving the reporter file.
        const [r, ...rest] = s;
        const filename = await resolve(r, index);
        return filename === undefined ? undefined : [filename, ...rest];
    }

    const resolved = await Promise.all(settings.reporters.map((s, index) => resolveReporter(s, index)));
    const reporters = resolved.filter((r) => r !== undefined);
    const envIssues = envIssuesByReporter.flat();
    return envIssues.length ? { reporters, envIssues } : { reporters };
}
export function normalizeLanguageSettings(
    languageSettings: LanguageSetting[] | undefined,
): LanguageSetting[] | undefined {
    if (!languageSettings) return undefined;

    function fixLocale(s: LanguageSetting): LanguageSetting {
        const { local: locale, ...rest } = s;
        return util.clean({ locale, ...rest });
    }

    return languageSettings.map(fixLocale);
}
type NormalizeGitignoreRoot = Pick<CSpellUserSettings, 'gitignoreRoot'>;
export function normalizeGitignoreRoot(
    settings: NormalizeGitignoreRoot,
    pathToSettingsFile: URL,
): NormalizeGitignoreRoot {
    const { gitignoreRoot } = settings;
    if (!gitignoreRoot) return {};

    const roots = Array.isArray(gitignoreRoot) ? gitignoreRoot : [gitignoreRoot];

    return {
        gitignoreRoot: roots.map((p) => resolveFilePathToPath(p, pathToSettingsFile)),
    };
}

interface NormalizeSettingsGlobs {
    files?: CSpellUserSettings['files'];
    globRoot?: CSpellUserSettings['globRoot'];
    ignorePaths?: CSpellUserSettings['ignorePaths'];
}
interface NormalizeSettingsGlobsResult {
    ignorePaths?: GlobDef[];
    files?: GlobDef[];
}
export function normalizeSettingsGlobs(
    settings: NormalizeSettingsGlobs,
    pathToSettingsFile: URL,
): NormalizeSettingsGlobsResult {
    const { globRoot } = settings;

    const normalized: NormalizeSettingsGlobsResult = {};

    if (settings.ignorePaths) {
        normalized.ignorePaths = toGlobDef(settings.ignorePaths, globRoot, toFilePathOrHref(pathToSettingsFile));
    }

    if (settings.files) {
        normalized.files = toGlobDef(settings.files, globRoot, toFilePathOrHref(pathToSettingsFile));
    }

    return normalized;
}
export function normalizeCacheSettings(
    settings: Pick<CSpellUserSettings, 'cache'>,
    pathToSettingsFile: URL,
): Pick<CSpellUserSettings, 'cache'> {
    const { cache } = settings;
    if (cache === undefined) return {};
    const { cacheLocation } = cache;
    if (cacheLocation === undefined) return { cache };
    return { cache: { ...cache, cacheLocation: toFilePathOrHref(resolveFilePath(cacheLocation, pathToSettingsFile)) } };
}

function resolveFilePath(filename: string, pathToSettingsFile: URL): URL {
    const cwd = process.cwd();
    return resolveFileWithURL(filename.replace('${cwd}', cwd).replace(/^~/, homedir()), pathToSettingsFile);
}

function resolveFilePathToPath(filename: string, pathToSettingsFile: URL): string {
    const url = resolveFilePath(filename, pathToSettingsFile);
    return url.protocol === 'file:' ? fileURLToPath(url) : url.toString();
}

export function normalizeImport(imports: string | string[] | undefined): string[] {
    if (typeof imports === 'string') {
        return [imports];
    }
    if (Array.isArray(imports)) {
        return imports;
    }
    return [];
}
