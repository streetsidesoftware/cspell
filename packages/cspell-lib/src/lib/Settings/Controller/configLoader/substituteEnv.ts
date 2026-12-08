import { fileURLToPath } from 'node:url';

import type { CSpellSettings, DictionaryDefinition, LanguageSetting, ReporterSettings } from '@cspell/cspell-types';

import { canReadEnv, getEnv } from '../../../util/env.js';
import { PlaceholderError } from '../../../util/PlaceholderError.js';
import { isResolverPlaceholder, resolveRelativeTo } from '../../../util/resolveFile.js';
import { replaceTemplate } from '../../../util/templates.js';
import { isURLLike } from '../../../util/url.js';
import { clean } from '../../../util/util.js';
import { normalizeImport } from './normalizeRawSettings.js';

/**
 * What reading a config file needs from its paths after `${env:NAME}` substitution.
 */
export interface EnvSubstitution {
    /**
     * The config file's settings, with `${env:NAME}` replaced in the paths of reporters and dictionaries.
     * `import` keeps the names as written.
     */
    settings: CSpellSettings;
    /** The names to import. */
    imports: SubstitutedName[];
    /** The reporter names as written, by position in `reporters`, for those with a substitution. */
    writtenReporters: (string | undefined)[];
}

/**
 * A name to import, after `${env:NAME}` substitution.
 */
export interface SubstitutedName {
    /** The name with `${env:NAME}` replaced. */
    name: string;
    /** The name as written, if it had a substitution. */
    written?: string | undefined;
}

interface DictionaryPaths {
    path?: string | undefined;
    file?: string | undefined;
    btrie?: string | undefined;
}

interface DictionaryFields {
    dictionaryDefinitions?: DictionaryDefinition[] | undefined;
    languageSettings?: LanguageSetting[] | undefined;
}

/**
 * Replace `${env:NAME}` in the paths of a config file: `import`, `reporters`, and the dictionary paths.
 * Only a local config file gets substitution.
 *
 * A dictionary keeps each path that changed as written, in `__writtenPath` and `__writtenBTrie`, so output can name
 * it as written.
 * @param settings - the settings of the config file.
 * @param configUrl - where the config file is.
 */
export function substituteEnvInSettings(settings: CSpellSettings, configUrl: URL): EnvSubstitution {
    const names = normalizeImport(settings.import);
    const writtenReporters: (string | undefined)[] = [];
    if (configUrl.protocol !== 'file:') return { settings, imports: names.map((name) => ({ name })), writtenReporters };

    const withDictionaries = substituteInDictionaries(settings);
    const overrides = mapChanged(settings.overrides, substituteInDictionaries);
    const reporters = mapChanged(settings.reporters, substituteReporter);
    const substituted =
        withDictionaries === settings && overrides === settings.overrides && reporters === settings.reporters
            ? settings
            : clean({ ...withDictionaries, overrides, reporters });

    return { settings: substituted, imports: names.map(substituteName), writtenReporters };

    function substituteName(written: string): SubstitutedName {
        const name = substituteEnv(written, configUrl);
        return name === written ? { name } : { name, written };
    }

    function substituteReporter(reporter: ReporterSettings, index: number): ReporterSettings {
        if (typeof reporter === 'string') return substituteReporterName(reporter, index);
        if (!Array.isArray(reporter) || typeof reporter[0] !== 'string') return reporter;
        const [name, ...rest] = reporter;
        const value = substituteReporterName(name, index);
        return value === name ? reporter : ([value, ...rest] as ReporterSettings);
    }

    function substituteReporterName(written: string, index: number): string {
        const name = substituteEnv(written, configUrl);
        if (name !== written) writtenReporters[index] = written;
        return name;
    }

    function substituteInDictionaries<T extends DictionaryFields>(fields: T): T {
        const dictionaryDefinitions = mapChanged(fields.dictionaryDefinitions, substituteDictionary);
        const languageSettings = mapChanged(fields.languageSettings, substituteInLanguageSetting);
        if (dictionaryDefinitions === fields.dictionaryDefinitions && languageSettings === fields.languageSettings) {
            return fields;
        }
        return clean({ ...fields, dictionaryDefinitions, languageSettings }) as T;
    }

    function substituteInLanguageSetting(setting: LanguageSetting): LanguageSetting {
        const dictionaryDefinitions = mapChanged(setting.dictionaryDefinitions, substituteDictionary);
        if (!dictionaryDefinitions || dictionaryDefinitions === setting.dictionaryDefinitions) return setting;
        return { ...setting, dictionaryDefinitions };
    }

    function substituteDictionary(def: DictionaryDefinition): DictionaryDefinition {
        const { path, file, btrie } = def as DictionaryPaths;
        const writtenPath = path || file ? joinWritten(path, file) : undefined;
        const writtenBTrie = btrie ? joinWritten(btrie, file) : undefined;
        const newPath = writtenPath && substituteEnv(writtenPath, configUrl);
        const newBTrie = writtenBTrie && substituteEnv(writtenBTrie, configUrl);
        if (newPath === writtenPath && newBTrie === writtenBTrie) return def;
        // `file` is already joined into the paths.
        return clean({
            ...def,
            path: newPath,
            btrie: newBTrie,
            file: undefined,
            __writtenPath: newPath === writtenPath ? undefined : writtenPath,
            __writtenBTrie: newBTrie === writtenBTrie ? undefined : writtenBTrie,
        }) as DictionaryDefinition;
    }
}

/**
 * Replace each `${env:NAME}` in a path written in a config file: all of them, or none.
 * A path written as a URL is returned as is.
 * @param written - the path as written.
 * @param configUrl - where the config file is.
 * @returns the path with its variables replaced.
 */
export function substituteEnv(written: string, configUrl: URL): string {
    if (isURLLike(written) || !written.includes('${env:')) return written;

    const notSet = new Set<string>();
    const noAccess = new Set<string>();
    let placeholders = 0;
    const substituted = replaceTemplate(written, envValue);

    if (notSet.size || noAccess.size) throw new PlaceholderError(written, envReason(notSet, noAccess));
    if (isURLLike(substituted) && (placeholders > 1 || !written.startsWith('${env:'))) {
        throw new PlaceholderError(written, 'a URL can only come from a single variable at the start of the path');
    }
    try {
        const url = resolveRelativeTo(substituted, configUrl);
        if (url.protocol === 'file:') fileURLToPath(url);
    } catch {
        throw new PlaceholderError(written, 'not a valid URL');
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

/**
 * Join a dictionary path with the legacy `file` field as written.
 * A placeholder followed by `..` must stay in the path until it is substituted.
 */
function joinWritten(dir: string | undefined, file: string | undefined): string {
    if (!dir || !file) return dir || file || '';
    return /[/\\]$/.test(dir) ? dir + file : `${dir}/${file}`;
}

/**
 * Map a list, keeping the same list when no item changed.
 */
function mapChanged<T>(items: T[] | undefined, fn: (item: T, index: number) => T): T[] | undefined {
    if (!items) return items;
    const mapped = items.map(fn);
    return mapped.some((item, i) => item !== items[i]) ? mapped : items;
}
