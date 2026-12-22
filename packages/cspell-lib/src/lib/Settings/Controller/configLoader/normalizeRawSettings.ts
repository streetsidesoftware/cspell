import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

import type { CSpellUserSettings, GlobDef, LanguageSetting, ReporterSettings } from '@cspell/cspell-types';

import { resolveFile } from '../../../util/resolveFile.js';
import type { EnvSubstitution } from '../../../util/substituteEnv.js';
import type { OptionalOrUndefined, RemoveUndefined } from '../../../util/types.js';
import { resolveFileWithURL, toFilePathOrHref } from '../../../util/url.js';
import * as util from '../../../util/util.js';
import { mapDictDefsToInternal } from '../../internal/index.js';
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
    env: EnvSubstitution,
): RemoveUndefined<NormalizeDictionaryDefsParams> {
    const dictionaryDefinitions = mapDictDefsToInternal(settings.dictionaryDefinitions, settingsFileUrl, env);
    const languageSettings = settings.languageSettings?.map((langSetting) =>
        util.clean({
            ...langSetting,
            dictionaryDefinitions: mapDictDefsToInternal(langSetting.dictionaryDefinitions, settingsFileUrl, env),
        }),
    );

    return util.clean({
        dictionaryDefinitions,
        languageSettings,
    });
}
type NormalizeOverrides = Pick<CSpellUserSettings, 'globRoot' | 'overrides'>;
type NormalizeOverridesResult = Pick<CSpellUserSettings, 'overrides'>;
export function normalizeOverrides(
    settings: NormalizeOverrides,
    pathToSettingsFile: URL,
    env: EnvSubstitution,
): NormalizeOverridesResult {
    const { globRoot = toFilePathOrHref(new URL('.', pathToSettingsFile)) } = settings;
    const overrides = settings.overrides?.map((override) => {
        const filename = toGlobDef(override.filename, globRoot, toFilePathOrHref(pathToSettingsFile));
        const { dictionaryDefinitions, languageSettings } = normalizeDictionaryDefs(override, pathToSettingsFile, env);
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
export async function normalizeReporters(
    settings: NormalizeReporters,
    pathToSettingsFile: URL,
    env: EnvSubstitution,
): Promise<NormalizeReporters> {
    if (settings.reporters === undefined) return {};

    async function resolve(s: string): Promise<string> {
        if (s === 'default') return s;
        if (env.isNotReplaced(s)) throw notFoundError(s);
        const name = env.substitute(s);
        // The config file is rejected, so the name is never used.
        if (name === undefined) return s;
        const r = await resolveFile(name, pathToSettingsFile);
        if (!r.found) {
            // console.warn('Not found: %o', { filename: s, relativeTo: pathToSettingsFile.href });
            throw notFoundError(s);
        }
        return r.filename;
    }

    async function resolveReporter(s: ReporterSettings): Promise<ReporterSettings> {
        if (typeof s === 'string') {
            return resolve(s);
        }
        if (!Array.isArray(s) || typeof s[0] !== 'string') throw new TypeError('Invalid Reporter');
        // Preserve the shape of Reporter Setting while resolving the reporter file.
        const [r, ...rest] = s;
        return [await resolve(r), ...rest];
    }

    return {
        reporters: await Promise.all(settings.reporters.map(resolveReporter)),
    };
}

function notFoundError(name: string): Error {
    return new Error(`Not found: "${name}"`);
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

    const roots = (Array.isArray(gitignoreRoot) ? gitignoreRoot : [gitignoreRoot]).filter((r) => !!r);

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
