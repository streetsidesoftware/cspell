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

import type { ResolveFileError } from '../../util/resolveFile.js';
import { resolveRelativeTo } from '../../util/resolveFile.js';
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

export function mapDictDefsToInternal(defs: undefined, pathToSettingsFile: URL): undefined;
export function mapDictDefsToInternal(
    defs: DictionaryDefinition[],
    pathToSettingsFile: URL,
): DictionaryDefinitionInternalWithSource[];
export function mapDictDefsToInternal(
    defs: DictionaryDefinition[] | undefined,
    pathToSettingsFile: URL,
): DictionaryDefinitionInternalWithSource[] | undefined;
export function mapDictDefsToInternal(
    defs: DictionaryDefinition[] | undefined,
    pathToSettingsFile: URL,
): DictionaryDefinitionInternalWithSource[] | undefined {
    return defs?.map((def) => mapDictDefToInternal(def, pathToSettingsFile));
}

const internalDefs = new WeakWeakMap<DictionaryDefinition, DictionaryDefinitionInternalWithSource>();

export function mapDictDefToInternal(
    def: DictionaryDefinition,
    pathToSettingsFile: URL,
): DictionaryDefinitionInternalWithSource {
    return internalDefs.getOrInsertComputed(def, (def) => _mapDictDefToInternal(def, pathToSettingsFile));
}

function _mapDictDefToInternal(
    def: DictionaryDefinition,
    pathToSettingsFile: URL,
): DictionaryDefinitionInternalWithSource {
    if (isDictionaryDefinitionWithSource(def)) {
        return def;
    }
    const source = pathToSettingsFile.href;
    if (isDictionaryDefinitionInlineInternal(def)) {
        return { ...def, __source: source };
    }

    return new _DictionaryDefinitionInternalWithSource(def, pathToSettingsFile);
}

function determineName(filename: string, options: DictionaryDefinition): string {
    return options.name || path.basename(filename);
}

const noSuggestDefs = new WeakMap<DictionaryDefinitionInternal, DictionaryDefinitionInternal>();
/** Maps a `noSuggest` copy back to the definition it was made from. */
const noSuggestOriginals = new WeakMap<object, DictionaryDefinitionInternal>();

/**
 * Set `noSuggest` on a copy of the definition. The copy is reused until `noSuggest` changes.
 */
function withNoSuggest(def: DictionaryDefinitionInternal, noSuggest: boolean): DictionaryDefinitionInternal {
    const found = noSuggestDefs.get(def);
    if (found?.noSuggest === noSuggest) return found;
    const copy = { ...def, noSuggest };
    noSuggestDefs.set(def, copy);
    noSuggestOriginals.set(copy, def);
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

/**
 * The errors from resolving each file of a dictionary definition.
 */
export interface DictionaryDefFileErrors {
    readonly path: ResolveFileError[];
    readonly btrie: ResolveFileError[];
}

const noFileErrors: DictionaryDefFileErrors = { path: [], btrie: [] };

/**
 * A `noSuggest` copy has the errors of the definition it was made from.
 */
export function dictionaryDefFileErrors(
    def: DictionaryDefinition | DictionaryDefinitionInternal,
): DictionaryDefFileErrors {
    const original = noSuggestOriginals.get(def) ?? def;
    return original instanceof _DictionaryDefinitionInternalWithSource ? original.fileErrors : noFileErrors;
}

type DDI = Omit<RequireOptional<DictionaryFileDefinitionInternalWithSource>, '__source' | 'weightMap' | 'toJSON'>;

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
    #ddi: DDI;
    #def: DictionaryDefinition;
    #fileErrors: DictionaryDefFileErrors;

    constructor(
        def: DictionaryDefinition,
        readonly sourceURL: URL,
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
        const filePath = fixDicPath(relPath, file);
        const name = determineName(filePath, def);

        const resolved = resolveRelativeTo(filePath, defaultPath);
        const resolvedPath = toFilePathOrHref(resolved.url);
        const resolvedBTrie = btrie ? resolveRelativeTo(fixDicPath(btrie, file), defaultPath) : undefined;
        const bTriePath = resolvedBTrie && toFilePathOrHref(resolvedBTrie.url);
        this.#fileErrors = { path: resolved.errors, btrie: resolvedBTrie?.errors ?? [] };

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

    get fileErrors(): DictionaryDefFileErrors {
        return this.#fileErrors;
    }

    toJSON() {
        return this.#ddi;
    }

    __getOriginalDefinition() {
        return this.#def;
    }
}
