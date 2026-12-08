import { fileURLToPath } from 'node:url';

import type { CSpellSettings, DictionaryDefinition, LanguageSetting, ReporterSettings } from '@cspell/cspell-types';

import { canReadEnv, getEnv } from '../../../util/env.js';
import { recordSubstitutedPath } from '../../../util/pathToShow.js';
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
    /** The names to import, with `${env:NAME}` replaced. */
    imports: string[];
    /** The path as written, keyed by the path after the substitution. */
    written: Map<string, string>;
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
 * Each dictionary path that changed is recorded with where it resolves, so output can name it as written.
 * @param settings - the settings of the config file.
 * @param configUrl - where the config file is.
 */
export function substituteEnvInSettings(settings: CSpellSettings, configUrl: URL): EnvSubstitution {
    const imports = normalizeImport(settings.import);
    const written = new Map<string, string>();
    if (configUrl.protocol !== 'file:') return { settings, imports, written };

    const withDictionaries = substituteInDictionaries(settings);
    const overrides = mapChanged(settings.overrides, substituteInDictionaries);
    const reporters = mapChanged(settings.reporters, substituteReporter);
    const substituted =
        withDictionaries === settings && overrides === settings.overrides && reporters === settings.reporters
            ? settings
            : clean({ ...withDictionaries, overrides, reporters });

    return { settings: substituted, imports: imports.map(substitute), written };

    function substitute(path: string): string {
        const value = substituteEnv(path, configUrl);
        if (value !== path) written.set(value, path);
        return value;
    }

    function substituteReporter(reporter: ReporterSettings): ReporterSettings {
        if (typeof reporter === 'string') return substitute(reporter);
        if (!Array.isArray(reporter) || typeof reporter[0] !== 'string') return reporter;
        const [name, ...rest] = reporter;
        const value = substitute(name);
        return value === name ? reporter : ([value, ...rest] as ReporterSettings);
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
        return dictionaryDefinitions === setting.dictionaryDefinitions
            ? setting
            : { ...setting, dictionaryDefinitions };
    }

    function substituteDictionary(def: DictionaryDefinition): DictionaryDefinition {
        const { path, file, btrie } = def as DictionaryPaths;
        const writtenPath = path || file ? joinWritten(path, file) : undefined;
        const writtenBTrie = btrie ? joinWritten(btrie, file) : undefined;
        const newPath = writtenPath && substituteDictionaryPath(writtenPath);
        const newBTrie = writtenBTrie && substituteDictionaryPath(writtenBTrie);
        if (newPath === writtenPath && newBTrie === writtenBTrie) return def;
        // `file` is already joined into the paths.
        return clean({ ...def, path: newPath, btrie: newBTrie, file: undefined }) as DictionaryDefinition;
    }

    function substituteDictionaryPath(path: string): string {
        const value = substituteEnv(path, configUrl);
        if (value !== path) recordSubstitutedPath(resolveRelativeTo(value, configUrl), path);
        return value;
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
function mapChanged<T>(items: T[] | undefined, fn: (item: T) => T): T[] | undefined {
    if (!items) return items;
    const mapped = items.map(fn);
    return mapped.some((item, i) => item !== items[i]) ? mapped : items;
}
