import { homedir } from 'node:os';
import * as path from 'node:path';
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
import { patchFilename, resolveFile } from '../../../util/resolveFile.js';
import type { OptionalOrUndefined, RemoveUndefined } from '../../../util/types.js';
import { isURLLike, relativeToCwd, resolveFileWithURL, toFilePathOrHref } from '../../../util/url.js';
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

    /**
     * @param entry - the entry's position in the list of reporters, counted from 1.
     */
    constructor(readonly entry: number) {
        super('must be a string, or an array whose first item is a string');
    }
}

type ReporterError = ResolveFileError | ReporterEntryError;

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
    if (settings.reporters === undefined) return {};

    // Indexed by reporter, so the errors keep the order of the reporters.
    const errorsByReporter: ReporterError[][] = [];

    async function resolve(s: string, index: number): Promise<string | undefined> {
        if (s === 'default') return s;
        const r = await resolveFile(s, pathToSettingsFile);
        if (r.errors) {
            errorsByReporter[index] = r.errors;
            return undefined;
        }
        if (!r.found) {
            const name = patchFilename(s).filename;
            errorsByReporter[index] = [new FileNotFoundError(isPackageName(name) ? name : r.filename)];
            return undefined;
        }
        return r.filename;
    }

    async function resolveReporter(s: ReporterSettings, index: number): Promise<ReporterSettings | undefined> {
        if (typeof s === 'string') {
            return resolve(s, index);
        }
        if (!Array.isArray(s) || typeof s[0] !== 'string') {
            errorsByReporter[index] = [new ReporterEntryError(index + 1)];
            return undefined;
        }
        // Preserve the shape of Reporter Setting while resolving the reporter file.
        const [r, ...rest] = s;
        const filename = await resolve(r, index);
        return filename === undefined ? undefined : [filename, ...rest];
    }

    const resolved = await Promise.all(settings.reporters.map((s, index) => resolveReporter(s, index)));
    const reporters = resolved.filter((r) => r !== undefined);
    const errors = errorsByReporter.flat();
    return errors.length ? { reporters, errors } : { reporters };
}

/**
 * One line per reporter that was left out.
 */
export function reporterErrorsMessage(errors: ReporterError[], source: URL): string {
    const relSource = relativeToCwd(source);
    const fileErrors = errors.filter((error): error is ResolveFileError => !(error instanceof ReporterEntryError));
    const errorsByFile = util.groupBy(fileErrors, (error) => error.filename);
    const lines = errors.map((error) =>
        error instanceof ReporterEntryError
            ? `Reporter entry ${error.entry} in "${relSource}": ${error.message}`
            : pathErrorsMessage('Reporter', errorsByFile.get(error.filename) ?? [error], source),
    );
    return util.unique(lines).join('\n');
}

/**
 * Node reads a name that is not a path or a URL as a package name.
 * @param name - a name with its placeholders filled in.
 */
function isPackageName(name: string): boolean {
    return !/^\.{0,2}[/\\]/.test(name) && !path.isAbsolute(name) && !isURLLike(name);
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
