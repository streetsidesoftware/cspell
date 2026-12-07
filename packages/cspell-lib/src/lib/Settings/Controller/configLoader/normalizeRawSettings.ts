import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

import type {
    CSpellUserSettings,
    DictionaryDefinition,
    GlobDef,
    LanguageSetting,
    ReporterSettings,
} from '@cspell/cspell-types';

import type { ResolveFileError } from '../../../util/filePathErrors.js';
import { FileNotFoundError } from '../../../util/filePathErrors.js';
import { pathErrorsMessage } from '../../../util/pathErrorsMessage.js';
import { resolveFile } from '../../../util/resolveFile.js';
import type { OptionalOrUndefined, RemoveUndefined } from '../../../util/types.js';
import { relativeToCwd, resolveFileWithURL, toFilePathOrHref } from '../../../util/url.js';
import * as util from '../../../util/util.js';
import { isDictionaryFileDefinitionInternal, mapDictDefsToInternal } from '../../internal/index.js';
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

interface DictionaryPathErrors {
    name: string;
    errors: ResolveFileError[];
}

/**
 * The errors from resolving the paths of normalized dictionary definitions, one entry per definition with errors,
 * including the definitions in `languageSettings` and `overrides`.
 */
export function* dictionaryPathErrors(settings: SettingsWithDictionaryDefs): Iterable<DictionaryPathErrors> {
    for (const def of settings.dictionaryDefinitions ?? []) {
        if (isDictionaryFileDefinitionInternal(def) && def.__errors) yield { name: def.name, errors: def.__errors };
    }
    for (const languageSetting of settings.languageSettings ?? []) {
        yield* dictionaryPathErrors(languageSetting);
    }
    for (const override of settings.overrides ?? []) {
        yield* dictionaryPathErrors(override);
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

class ReporterEntryError extends Error {
    override name = 'ReporterEntryError';

    constructor(public entry: ReporterSettings) {
        super('must be a string, or an array whose first item is a string');
    }
}

class ReporterTypeError extends TypeError {
    override name = 'ReporterTypeError';

    constructor(public reporters: unknown) {
        super('Expected an array of reporters');
    }
}

type ReporterError = ResolveFileError | ReporterEntryError | ReporterTypeError;

interface NormalizedReporters {
    /**
     * The problems with the reporters that were left out.
     */
    errors?: ReporterError[] | undefined;
    reporters?: CSpellUserSettings['reporters'];
}

export async function normalizeReporters(
    settings: NormalizeReporters,
    pathToSettingsFile: URL,
): Promise<NormalizedReporters> {
    const sReporters = settings.reporters;
    // Empty reporters is treated as no reporters specified.
    if (sReporters === undefined || sReporters === null) return {};
    if (!Array.isArray(sReporters)) {
        return { errors: [new ReporterTypeError(settings.reporters)] };
    }

    interface ResolvedReporter {
        reporter: ReporterSettings;
        errors?: ReporterError[] | undefined;
    }

    async function resolveReporter(s: ReporterSettings): Promise<ResolvedReporter> {
        const result: ResolvedReporter = { reporter: s };
        const name = typeof s === 'string' ? s : Array.isArray(s) && typeof s[0] === 'string' ? s[0] : undefined;
        if (!name) {
            result.errors = [new ReporterEntryError(s)];
            return result;
        }
        if (name === 'default') return result;

        const r = await resolveFile(name, pathToSettingsFile);
        if (r.errors) {
            result.errors = r.errors;
            return result;
        }
        if (!r.found) {
            result.errors = [new FileNotFoundError(r.filename, name)];
            return result;
        }
        if (Array.isArray(s)) {
            result.reporter = [...s];
            result.reporter[0] = r.filename;
        } else {
            result.reporter = r.filename;
        }
        return result;
    }

    const resolved = await Promise.all(sReporters.map((s) => resolveReporter(s)));
    const reporters = resolved.filter((r) => !r.errors).map((r) => r.reporter);
    const errors = resolved.filter((r) => r.errors).flatMap((r) => r.errors ?? []);
    return errors.length ? { reporters, errors } : { reporters };
}

/**
 * One line per reporter that was left out.
 */
export function reporterErrorsMessage(errors: ReporterError[], source: URL): string {
    const relSource = relativeToCwd(source);
    const fileErrors = errors.filter(
        (error): error is ResolveFileError =>
            !(error instanceof ReporterEntryError) && !(error instanceof ReporterTypeError),
    );
    const errorsByFile = util.groupBy(fileErrors, (error) => error.filename);
    const lines = errors.map(mapReporterError);
    return util.unique(lines).join('\n');

    function mapReporterError(error: ReporterError): string {
        if (error instanceof ReporterTypeError) {
            return `Invalid reporters configuration in "${relSource}": ${error.message}`;
        }
        if (!(error instanceof ReporterEntryError)) {
            return pathErrorsMessage('Reporter', errorsByFile.get(error.filename) ?? [error], source);
        }
        return `Reporter entry ${toJSON(error.entry)} in "${relSource}": ${error.message}`;
    }

    function toJSON(value: unknown): string {
        try {
            return JSON.stringify(value);
        } catch {
            return String(value);
        }
    }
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
