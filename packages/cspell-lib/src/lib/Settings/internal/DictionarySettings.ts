import * as path from 'node:path';

import type {
    CustomDictionaryScope,
    DictionaryDefinition,
    DictionaryDefinitionAugmented,
    DictionaryDefinitionCustom,
    DictionaryFileTypes,
    DictionaryInformation,
    ReplaceMap,
} from '@cspell/cspell-types';
import { WeakWeakMap } from '@streetsidesoftware/auto-resolve-map';
import type { WeightMap } from 'cspell-trie-lib';
import { mapDictionaryInformationToWeightMap } from 'cspell-trie-lib';

import { FilePathError } from '../../util/FilePathError.js';
import { resolveRelativeTo } from '../../util/resolveFile.js';
import type { EnvSubstitution } from '../../util/substituteEnv.js';
import { checkNoEnv } from '../../util/substituteEnv.js';
import type { RequireOptional, UnionFields } from '../../util/types.js';
import { toFilePathOrHref } from '../../util/url.js';
import { clean } from '../../util/util.js';
import type { DictionaryReferenceCollection } from '../DictionaryReferenceCollection.js';
import { createDictionaryReferenceCollection } from '../DictionaryReferenceCollection.js';
import type { CSpellSettingsInternal } from './CSpellSettingsInternalDef.js';
import type {
    DictionaryDefinitionInternal,
    DictionaryDefinitionInternalWithSource,
    DictionaryFileDefinitionInternalWithSource,
} from './InternalDictionaryDef.js';
import { isDictionaryDefinitionInlineInternal } from './InternalDictionaryDef.js';

export type DefMapArrayItem = [string, DictionaryDefinitionInternal];

/**
 * Combines the list of desired dictionaries with the list of dictionary
 * definitions. Order does not matter, but the number of leading `!` does.
 *
 * Excluding dictionaries.
 * - Adding `!` to a dictId will remove the dictionary.
 * - Adding `!!` will add it back.
 *
 * @param dictRefCol - dictionaries desired
 * @param defs - dictionary definitions
 * @returns map from dictIds to definitions
 */
export function filterDictDefsToLoad(
    dictRefCol: DictionaryReferenceCollection,
    defs: DictionaryDefinitionInternal[],
): DictionaryDefinitionInternal[] {
    const allActiveDefs = defs.filter(({ name }) => dictRefCol.isEnabled(name)).map(fixPath);
    return [...new Map(allActiveDefs.map((d) => [d.name, d])).values()];
}

function fixPath(def: DictionaryDefinitionInternal): DictionaryDefinitionInternal {
    // Only `file` needs fixing. Dictionaries are cached by definition, so avoid making a copy.
    if (!def.file) return def;
    const newPath = fixDicPath(def.path, def.file);
    const newBTriePath = def.btrie ? fixDicPath(def.btrie, def.file) : undefined;
    return {
        ...def,
        file: undefined,
        path: newPath,
        btrie: newBTriePath,
    };
}

function fixDicPath(defPath: string | undefined, defFile: string | undefined): string {
    const parts = [defPath || '', defFile || ''].filter((p) => !!p);
    return parts.length > 1 ? path.join(...parts) : parts[0] || '';
}

export function mapDictDefsToInternal(defs: undefined, pathToSettingsFile: URL, env?: EnvSubstitution): undefined;
export function mapDictDefsToInternal(
    defs: DictionaryDefinition[],
    pathToSettingsFile: URL,
    env?: EnvSubstitution,
): DictionaryDefinitionInternalWithSource[];
export function mapDictDefsToInternal(
    defs: DictionaryDefinition[] | undefined,
    pathToSettingsFile: URL,
    env?: EnvSubstitution,
): DictionaryDefinitionInternalWithSource[] | undefined;
/**
 * @param defs - the dictionary definitions.
 * @param pathToSettingsFile - the config file, or where the settings came from.
 * @param env - replaces `${env:NAME}` in the paths, when the definitions come from reading a config file.
 */
export function mapDictDefsToInternal(
    defs: DictionaryDefinition[] | undefined,
    pathToSettingsFile: URL,
    env?: EnvSubstitution,
): DictionaryDefinitionInternalWithSource[] | undefined {
    return defs?.map((def) => mapDictDefToInternal(def, pathToSettingsFile, env));
}

const internalDefs = new WeakWeakMap<DictionaryDefinition, DictionaryDefinitionInternalWithSource>();

export function mapDictDefToInternal(
    def: DictionaryDefinition,
    pathToSettingsFile: URL,
    env?: EnvSubstitution,
): DictionaryDefinitionInternalWithSource {
    // Not cached, so each read of a config file records its own failures.
    if (env) return _mapDictDefToInternal(def, pathToSettingsFile, env);
    return internalDefs.getOrInsertComputed(def, (def) => _mapDictDefToInternal(def, pathToSettingsFile));
}

function _mapDictDefToInternal(
    def: DictionaryDefinition,
    pathToSettingsFile: URL,
    env?: EnvSubstitution,
): DictionaryDefinitionInternalWithSource {
    if (isDictionaryDefinitionWithSource(def)) {
        return def;
    }
    const source = pathToSettingsFile.href;
    if (isDictionaryDefinitionInlineInternal(def)) {
        return { ...def, __source: source };
    }

    return new _DictionaryDefinitionInternalWithSource(def, pathToSettingsFile, env);
}

function determineName(filename: string, options: DictionaryDefinition): string {
    return options.name || path.basename(filename);
}

const noSuggestDefs = new WeakMap<DictionaryDefinitionInternal, DictionaryDefinitionInternal>();

/**
 * Set `noSuggest` on a copy of the definition. The copy is reused until `noSuggest` changes.
 */
function withNoSuggest(def: DictionaryDefinitionInternal, noSuggest: boolean): DictionaryDefinitionInternal {
    const found = noSuggestDefs.get(def);
    if (found?.noSuggest === noSuggest) return found;
    const copy = { ...def, noSuggest };
    noSuggestDefs.set(def, copy);
    return copy;
}

export function calcDictionaryDefsToLoad(settings: CSpellSettingsInternal): DictionaryDefinitionInternal[] {
    const { dictionaries = [], dictionaryDefinitions = [], noSuggestDictionaries = [] } = settings;
    const colNoSug = createDictionaryReferenceCollection(noSuggestDictionaries);
    const colDicts = createDictionaryReferenceCollection([...dictionaries, ...colNoSug.enabled()]);
    const modDefs = dictionaryDefinitions.map((def) => {
        const enabled = colNoSug.isEnabled(def.name);
        return enabled === undefined ? def : withNoSuggest(def, enabled);
    });
    return filterDictDefsToLoad(colDicts, modDefs);
}

type DictDef = Partial<
    UnionFields<UnionFields<DictionaryDefinition, DictionaryDefinitionAugmented>, DictionaryDefinitionCustom>
>;

export function isDictionaryDefinitionWithSource(
    d: DictionaryDefinition | DictionaryDefinitionInternalWithSource,
): d is DictionaryDefinitionInternalWithSource {
    return isDictionaryFileDefinitionInternalWithSource(d) || isDictionaryDefinitionInlineInternalWithSource(d);
}

export function isDictionaryDefinitionInternal(
    def: DictionaryDefinition | DictionaryDefinitionInternal,
): def is DictionaryDefinitionInternal {
    return def instanceof _DictionaryDefinitionInternalWithSource;
}

export function isDictionaryFileDefinitionInternalWithSource(
    def: DictionaryDefinition | DictionaryDefinitionInternal,
): def is DictionaryFileDefinitionInternalWithSource {
    return def instanceof _DictionaryDefinitionInternalWithSource;
}

export function isDictionaryDefinitionInlineInternalWithSource(
    def: DictionaryDefinition | DictionaryDefinitionInternal,
): def is DictionaryDefinitionInternalWithSource {
    return isDictionaryDefinitionInlineInternal(def) && !!def.__source;
}

type DDI = Omit<
    RequireOptional<DictionaryFileDefinitionInternalWithSource>,
    '__source' | '__rawPath' | '__rawBTrie' | '__pathError' | 'weightMap' | 'toJSON'
>;

class _DictionaryDefinitionInternalWithSource implements DictionaryFileDefinitionInternalWithSource {
    private _weightMap: WeightMap | undefined;
    readonly name: string;
    readonly path: string;
    readonly addWords?: boolean;
    readonly description?: string;
    readonly dictionaryInformation?: DictionaryInformation;
    readonly type?: DictionaryFileTypes;
    readonly file?: undefined;
    readonly repMap?: ReplaceMap;
    readonly useCompounds?: boolean;
    readonly noSuggest?: boolean;
    readonly ignoreForbiddenWords?: boolean;
    readonly scope?: CustomDictionaryScope | CustomDictionaryScope[];
    readonly __source: string;
    readonly __rawPath?: string | undefined;
    readonly __rawBTrie?: string | undefined;
    readonly __pathError?: FilePathError | undefined;
    #ddi: DDI;
    #def: DictionaryDefinition;

    constructor(
        def: DictionaryDefinition,
        readonly sourceURL: URL,
        env?: EnvSubstitution,
    ) {
        this.#def = def;
        this.__source = sourceURL.href;
        // this bit of assignment is to have the compiler help use if any new fields are added.
        const defAll: DictDef = def;
        const {
            path: relPath = '',
            file = '',
            btrie,
            addWords,
            description,
            dictionaryInformation,
            type,
            repMap,
            noSuggest,
            kind,
            ignoreForbiddenWords,
            scope,
            supportNonStrictSearches,
            useCompounds,
        } = defAll;
        const defaultPath = sourceURL;
        const dictPath = substituteDictPath(relPath, file, env);
        const filePath = dictPath.path;
        const name = determineName(fixDicPath(relPath, file), def);

        // A path that can't be used is kept as it is, and never parsed.
        const resolvedURL = dictPath.error ? undefined : resolveRelativeTo(filePath, defaultPath);
        const resolvedPath = resolvedURL ? toFilePathOrHref(resolvedURL) : filePath;
        const bTrie = btrie ? substituteDictPath(btrie, file, env) : undefined;
        const bTrieURL = bTrie?.path && !bTrie.error ? resolveRelativeTo(bTrie.path, defaultPath) : undefined;
        const bTriePath = bTrieURL ? toFilePathOrHref(bTrieURL) : bTrie?.path || undefined;

        this.__rawPath = rawPathToShow(dictPath.raw, resolvedURL, env);
        this.__rawBTrie = rawPathToShow(bTrie?.raw, bTrieURL, env);
        this.__pathError = dictPath.error || bTrie?.error;

        const ddi: DDI = {
            name,
            file: undefined,
            path: resolvedPath,
            btrie: bTriePath,
            addWords,
            description,
            dictionaryInformation,
            type,
            repMap,
            noSuggest,
            kind,
            ignoreForbiddenWords,
            supportNonStrictSearches,
            scope,
            useCompounds,
        };

        Object.assign(this, clean(ddi));
        this.#ddi = ddi;
        this.name = ddi.name;
        this.file = ddi.file;
        this.path = ddi.path;
        this._weightMap = this.dictionaryInformation
            ? mapDictionaryInformationToWeightMap(this.dictionaryInformation)
            : undefined;
    }

    get weightMap() {
        return this._weightMap;
    }

    toJSON() {
        return this.#ddi;
    }

    __getOriginalDefinition() {
        return this.#def;
    }
}

/**
 * Joins a dictionary path with the legacy `file` field, then replaces `${env:NAME}` in the joined path as a whole.
 * Without `env`, the joined path can't hold `${env:NAME}`.
 * @returns the path to use, and the raw path when a substitution changed it or it can't be used.
 */
function substituteDictPath(
    dir: string,
    file: string,
    env: EnvSubstitution | undefined,
): { path: string; raw?: string | undefined; error?: FilePathError | undefined } {
    const raw = joinRaw(dir, file);
    if (!env) {
        const error = checkNoEnv(raw);
        return error ? { path: raw, raw, error } : { path: fixDicPath(dir, file) };
    }
    if (env.isNotReplaced(raw)) return { path: raw, raw, error: new FilePathError(raw, `Not found: "${raw}"`) };
    const substituted = raw ? env.substitute(raw) : raw;
    if (substituted === raw) return { path: fixDicPath(dir, file) };
    // The config file is rejected, so the path is never used.
    if (substituted === undefined) return { path: '' };
    return { path: substituted, raw };
}

/**
 * Which raw path is kept:
 * - none for a local file from a substitution: it's named as it resolves, so it must exist, and it's checked once the
 *   config file is read;
 * - for anything else, the raw path, which names the dictionary if it fails to load.
 * @returns the raw path to keep, if any.
 */
function rawPathToShow(
    raw: string | undefined,
    url: URL | undefined,
    env: EnvSubstitution | undefined,
): string | undefined {
    if (!raw) return undefined;
    if (!env || url?.protocol !== 'file:') return raw;
    env.requireFile(raw, url);
    return undefined;
}

/**
 * Joins without normalizing, so the result is still a raw path and a `..` can't remove a placeholder.
 */
function joinRaw(dir: string, file: string): string {
    if (!dir || !file) return dir || file;
    return /[/\\]$/.test(dir) ? dir + file : `${dir}/${file}`;
}
