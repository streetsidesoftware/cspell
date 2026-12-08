import assert from 'node:assert';

import type {
    AdvancedCSpellSettingsWithSourceTrace,
    CSpellSettings,
    CSpellSettingsWithSourceTrace,
    CSpellUserSettings,
    DocumentParser,
    ImportFileRef,
    Parser,
    Plugin,
    Source,
} from '@cspell/cspell-types';
import { autoResolve, AutoResolveWeakMap } from '@streetsidesoftware/auto-resolve-map';

import { onClearCache } from '../events/index.js';
import { getEnv } from '../util/env.js';
import { PlaceholderError, toConfigError } from '../util/PlaceholderError.js';
import type { OptionalOrUndefined } from '../util/types.js';
import { cwdURL, toFilePathOrHref, toFileUrl } from '../util/url.js';
import * as util from '../util/util.js';
import { configSettingsFileVersion0_1, ENV_CSPELL_GLOB_ROOT } from './constants.js';
import type { CSpellSettingsInternal, CSpellSettingsInternalFinalized } from './internal/index.js';
import {
    calcDictionaryDefsToLoad,
    cleanCSpellSettingsInternal as csi,
    isCSpellSettingsInternal,
    mapDictDefsToInternal,
} from './internal/index.js';
import { mergeList, mergeListUnique } from './mergeList.js';
import { resolvePatterns } from './patterns.js';
import { CwdUrlResolver } from './resolveCwd.js';
import { walkToJSONObj } from './util/settingsToJson.js';

type CSpellSettingsWST = AdvancedCSpellSettingsWithSourceTrace;
export type CSpellSettingsWSTO = OptionalOrUndefined<AdvancedCSpellSettingsWithSourceTrace>;
export type CSpellSettingsI = CSpellSettingsInternal;

export { stats as getMergeStats } from './mergeList.js';

const emptyWords: string[] = [];
Object.freeze(emptyWords);

const cachedMerges = new AutoResolveWeakMap<string[], WeakMap<string[], string[]>>();

const mergeCache = new AutoResolveWeakMap<
    CSpellSettingsWSTO | CSpellSettingsI,
    WeakMap<CSpellSettingsWSTO | CSpellSettingsI, CSpellSettingsI>
>();

const cacheInternalSettings = new AutoResolveWeakMap<CSpellSettingsI | CSpellSettingsWSTO, CSpellSettingsI>();

const parserCache = new AutoResolveWeakMap<
    Exclude<CSpellSettingsI['plugins'], undefined>,
    Map<string, Parser | DocumentParser>
>();
const emptyParserMap = new Map<string, Parser | DocumentParser>();
const cwdResolver = new CwdUrlResolver();
let envCSpellGlobRoot = getEnv(ENV_CSPELL_GLOB_ROOT);

onClearCache(() => {
    parserCache.clear();
    emptyParserMap.clear();
    cachedMerges.clear();
    mergeCache.clear();
    cacheInternalSettings.clear();
    cwdResolver.reset();
    envCSpellGlobRoot = getEnv(ENV_CSPELL_GLOB_ROOT);
});

function _mergeWordsCached(left: string[], right: string[]): string[] {
    const map = autoResolve(cachedMerges, left, () => new WeakMap<string[], string[]>());
    return autoResolve(map, right, () => [...left, ...right]);
}

/**
 * Merges two lists of words.
 * Order is preserved.
 */
function mergeWordsCached(left: undefined, right: undefined): undefined;
function mergeWordsCached(left: string[], right: string[]): string[];
function mergeWordsCached(left: undefined, right: string[]): string[];
function mergeWordsCached(left: string[], right: undefined): string[];
function mergeWordsCached(left: string[] | undefined, right: string[] | undefined): string[] | undefined;
function mergeWordsCached(left: string[] | undefined, right: string[] | undefined): string[] | undefined {
    if (!Array.isArray(left) || !left.length) {
        return Array.isArray(right) ? (right.length ? right : emptyWords) : undefined;
    }
    if (!Array.isArray(right) || !right.length) return left;

    return _mergeWordsCached(left, right);
}

function mergeObjects(left: undefined, right: undefined): undefined;
function mergeObjects<T>(left: T, right: undefined): T;
function mergeObjects<T>(left: T, right: T): T;
function mergeObjects<T>(left: undefined, right: T): T;
function mergeObjects<T>(left?: T, right?: T): T | undefined {
    if (!left || typeof left !== 'object') return !right || typeof right !== 'object' ? undefined : right;
    if (!right || typeof right !== 'object') return left;
    return { ...left, ...right };
}

function replaceIfNotEmpty<T>(left: Array<T> = [], right: Array<T> = []) {
    const filtered = right.filter((a) => !!a);
    if (filtered.length) {
        return filtered;
    }
    return left;
}

export function toCSpellSettingsWithSourceTrace(settings: CSpellSettingsWSTO | CSpellSettingsI): CSpellSettingsWSTO {
    return walkToJSONObj(settings) as CSpellSettingsWSTO;
}

export function toCSpellSettingsWithOutSourceTrace(settings: CSpellSettingsWSTO | CSpellSettingsI): CSpellSettings {
    const { __importRef, __imports, source: _source, ...rest } = toCSpellSettingsWithSourceTrace(settings);
    return util.clean(rest);
}

export function mergeSettings(
    left: CSpellSettingsWSTO | CSpellSettingsI,
    ...settings: (CSpellSettingsWSTO | CSpellSettingsI | undefined)[]
): CSpellSettingsI {
    const rawSettings = settings.filter(util.isDefined).reduce<CSpellSettingsI>(merge, toInternalSettings(left));
    return util.clean(rawSettings);
}

function isEmpty(obj: object) {
    return !obj || Object.keys(obj).length === 0;
}

function merge(left: CSpellSettingsI, right: CSpellSettingsWSTO | CSpellSettingsI): CSpellSettingsI {
    const map = mergeCache.getOrInsertComputed(left, () => new WeakMap());
    return autoResolve(map, right, () => _merge(left, right));
}

function _merge(
    left: CSpellSettingsWSTO | CSpellSettingsI,
    right: CSpellSettingsWSTO | CSpellSettingsI,
): CSpellSettingsI {
    const _left = toInternalSettings(left);
    const _right = toInternalSettings(right);
    if (left === right) {
        return _left;
    }
    if (isEmpty(right)) {
        return _left;
    }
    if (isEmpty(left)) {
        return _right;
    }
    if (isLeftAncestorOfRight(_left, _right)) {
        return _right;
    }
    if (doesLeftHaveRightAncestor(_left, _right)) {
        return _left;
    }

    const includeRegExpList = takeRightOtherwiseLeft(_left.includeRegExpList, _right.includeRegExpList);

    const optionals = includeRegExpList?.length ? { includeRegExpList } : {};
    const version = max(_left.version, _right.version);

    const valuesToClear = {
        name: undefined,
        id: undefined,
        description: undefined,
        globRoot: undefined,
        import: undefined,
        __importRef: undefined,
    };

    const settings = csi({
        ..._left,
        ..._right,
        ...optionals,
        ...valuesToClear,
        version,
        words: mergeWordsCached(_left.words, _right.words),
        userWords: mergeWordsCached(_left.userWords, _right.userWords),
        flagWords: mergeWordsCached(_left.flagWords, _right.flagWords),
        ignoreWords: mergeWordsCached(_left.ignoreWords, _right.ignoreWords),
        suggestWords: mergeWordsCached(_left.suggestWords, _right.suggestWords),
        enabledLanguageIds: replaceIfNotEmpty(_left.enabledLanguageIds, _right.enabledLanguageIds),
        enableFiletypes: mergeList(_left.enableFiletypes, _right.enableFiletypes),
        enabledFileTypes: mergeObjects(_left.enabledFileTypes, _right.enabledFileTypes),
        ignoreRegExpList: mergeListUnique(_left.ignoreRegExpList, _right.ignoreRegExpList),
        patterns: mergeListUnique(_left.patterns, _right.patterns),
        substitutionDefinitions: mergeListUnique(_left.substitutionDefinitions, _right.substitutionDefinitions),
        // Not unique: a name listed again by a later config must also apply in its later position.
        substitutions: mergeList(_left.substitutions, _right.substitutions),
        softWordBreakDefinitions: mergeObjects(_left.softWordBreakDefinitions, _right.softWordBreakDefinitions),
        softWordBreaks: mergeObjects(_left.softWordBreaks, _right.softWordBreaks),
        dictionaryDefinitions: mergeListUnique(_left.dictionaryDefinitions, _right.dictionaryDefinitions),
        dictionaries: mergeListUnique(_left.dictionaries, _right.dictionaries),
        noSuggestDictionaries: mergeListUnique(_left.noSuggestDictionaries, _right.noSuggestDictionaries),
        languageSettings: mergeList(_left.languageSettings, _right.languageSettings),
        enabled: _right.enabled !== undefined ? _right.enabled : _left.enabled,
        files: mergeListUnique(_left.files, _right.files),
        ignorePathPresets: mergeObjects(_left.ignorePathPresets, _right.ignorePathPresets),
        ignorePaths: versionBasedMergeList(_left.ignorePaths, _right.ignorePaths, version),
        overrides: versionBasedMergeList(_left.overrides, _right.overrides, version),
        features: mergeObjects(_left.features, _right.features),
        source: mergeSources(_left, _right),
        plugins: mergeList(_left.plugins, _right.plugins),
        vfs: mergeObjects(_left.vfs, _right.vfs),
        __imports: mergeImportRefs(_left, _right),
    });
    return settings;
}

function versionBasedMergeList<T>(
    left: T[] | undefined,
    right: T[] | undefined,
    version: CSpellUserSettings['version'],
): T[] | undefined {
    if (version === configSettingsFileVersion0_1) {
        return takeRightOtherwiseLeft(left, right);
    }
    return mergeListUnique(left, right);
}

/**
 * Check to see if left is a left ancestor of right.
 * If that is the case, merging is not necessary:
 * @param left - setting on the left side of a merge
 * @param right - setting on the right side of a merge
 */
function isLeftAncestorOfRight(left: CSpellSettingsWSTO, right: CSpellSettingsWSTO): boolean {
    return hasAncestor(right, left, 0);
}

/**
 * Check to see if left has right as an ancestor to the right.
 * If that is the case, merging is not necessary:
 * @param left - setting on the left side of a merge
 * @param right - setting on the right side of a merge
 */
function doesLeftHaveRightAncestor(left: CSpellSettingsWSTO, right: CSpellSettingsWSTO): boolean {
    return hasAncestor(left, right, 1);
}

function hasAncestor(s: CSpellSettingsWSTO, ancestor: CSpellSettingsWSTO, side: number): boolean {
    const sources = s.source?.sources;
    if (!sources) return false;
    // calc the first or last index of the source array.
    const i = side ? sources.length - 1 : 0;
    const src = sources[i];
    return src === ancestor || (src && hasAncestor(src, ancestor, side)) || false;
}

export function mergeInDocSettings(left: CSpellSettingsWSTO, ...rest: CSpellSettingsWSTO[]): CSpellSettingsWST {
    const merged = mergeSettings(left, ...rest);
    return util.clean(merged);
}

/**
 * If right is non-empty return right, otherwise return left.
 * @param left - left hand values
 * @param right - right hand values
 */
function takeRightOtherwiseLeft(left: undefined, right: undefined): undefined;
function takeRightOtherwiseLeft<T>(left: T[], right: undefined): T[];
function takeRightOtherwiseLeft<T>(left: undefined, right: T[]): T[];
function takeRightOtherwiseLeft<T>(left: T[] | undefined, right: T[] | undefined): T[] | undefined;
function takeRightOtherwiseLeft<T>(left: T[] | undefined, right: T[] | undefined): T[] | undefined {
    if (right?.length) {
        return right;
    }
    return left || right;
}

/**
 *
 * @param settings - settings to finalize
 * @returns settings where all globs and file paths have been resolved.
 */
export function finalizeSettings(settings: CSpellSettingsWSTO | CSpellSettingsI): CSpellSettingsInternalFinalized {
    return _finalizeSettings(toInternalSettings(settings));
}

function _finalizeSettings(settings: CSpellSettingsI): CSpellSettingsInternalFinalized {
    // apply patterns to any RegExpLists.

    const finalized: CSpellSettingsInternalFinalized = {
        ...settings,
        finalized: true,
        ignoreRegExpList: resolvePatterns(settings.ignoreRegExpList, settings.patterns),
        includeRegExpList: resolvePatterns(settings.includeRegExpList, settings.patterns),
        parserFn: resolveParser(settings),
    };

    finalized.name = 'Finalized ' + (finalized.name || '');
    finalized.source = { name: settings.name || 'src', sources: [settings] };
    return finalized;
}

export function toInternalSettings(settings: undefined): undefined;
export function toInternalSettings(settings: CSpellSettingsI | CSpellSettingsWSTO): CSpellSettingsI;
export function toInternalSettings(settings?: CSpellSettingsI | CSpellSettingsWSTO): CSpellSettingsI | undefined;
export function toInternalSettings(settings?: CSpellSettingsI | CSpellSettingsWSTO): CSpellSettingsI | undefined {
    if (settings === undefined) return undefined;
    if (isCSpellSettingsInternal(settings)) return settings;

    return cacheInternalSettings.getOrInsertComputed(settings, _toInternalSettings);
}

function _toInternalSettings(settings: CSpellSettingsI | CSpellSettingsWSTO): CSpellSettingsI {
    const { dictionaryDefinitions: defs, ...rest } = settings;
    const sourceFileUrl = settings.source?.filename ? toFileUrl(settings.source.filename) : undefined;

    try {
        const dictionaryDefinitions = defs && mapDictDefsToInternal(defs, sourceFileUrl || resolveCwd());
        const setting = dictionaryDefinitions ? { ...rest, dictionaryDefinitions } : rest;
        return csi(setting);
    } catch (error) {
        // Settings that did not come from a config file: a dictionary path that can't be filled in rejects them.
        if (!(error instanceof PlaceholderError)) throw error;
        // Not `resolveCwd()`: the message would show the value of CSPELL_GLOB_ROOT.
        const from = sourceFileUrl || cwdURL();
        const __importRef = { filename: toFilePathOrHref(from), error: toConfigError(error, from) };
        return csi({ __importRef, source: settings.source });
    }
}

function mergeSources(left: CSpellSettingsWSTO, right: CSpellSettingsWSTO): Source {
    return {
        name: 'merged',
        sources: [left as CSpellSettingsWithSourceTrace, right as CSpellSettingsWithSourceTrace],
    };
}

function max(a: undefined, b: undefined): undefined;
function max<T>(a: T, b: undefined): T;
function max<T>(a: undefined, b: T): T;
function max<T>(a: T | undefined, b: T | undefined): T | undefined;
function max<T>(a: T | undefined, b: T | undefined): T | undefined {
    if (a === undefined || a === null) return b;
    if (b === undefined || b === null) return a;
    return a > b ? a : b;
}

/**
 * Return a list of Setting Sources used to create this Setting.
 * @param settings the settings to search
 */
export function getSources(settings: CSpellSettingsWSTO): CSpellSettingsWSTO[] {
    const visited = new Set<CSpellSettingsWSTO>();
    const sources: CSpellSettingsWSTO[] = [];

    function _walkSourcesTree(settings: CSpellSettingsWSTO | undefined): void {
        if (!settings || visited.has(settings)) return;
        visited.add(settings);
        if (!settings.source?.sources?.length) {
            sources.push(settings);
            return;
        }
        settings.source.sources.forEach(_walkSourcesTree);
    }

    _walkSourcesTree(settings);

    return sources;
}

type Imports = CSpellSettingsWSTO['__imports'];

function mergeImportRefs(left: CSpellSettingsWSTO, right: CSpellSettingsWSTO = {}): Imports | undefined {
    const imports = new Map(left.__imports || []);
    if (left.__importRef) {
        imports.set(left.__importRef.filename, left.__importRef);
    }
    if (right.__importRef) {
        imports.set(right.__importRef.filename, right.__importRef);
    }
    const rightImports = right.__imports?.values() || [];
    for (const ref of rightImports) {
        imports.set(ref.filename, ref);
    }
    return imports.size ? imports : undefined;
}

export interface ImportFileRefWithError extends ImportFileRef {
    error: Error;
}

export interface ConfigurationDependencies {
    configFiles: string[];
    dictionaryFiles: string[];
}

export function extractDependencies(settings: CSpellSettingsWSTO | CSpellSettingsI): ConfigurationDependencies {
    const settingsI = toInternalSettings(settings);
    const configFiles = [...(mergeImportRefs(settingsI) || [])].map(([filename]) => filename);
    const dictionaryFiles = calcDictionaryDefsToLoad(settingsI)
        .map((dict) => dict.path)
        .filter((file): file is string => !!file);

    return {
        configFiles,
        dictionaryFiles,
    };
}

function resolveCwd(): URL {
    return cwdResolver.resolveUrl(envCSpellGlobRoot);
}

function resolveParser(settings: CSpellSettingsI): DocumentParser | Parser | undefined {
    if (!settings.parser) return undefined;
    if (typeof settings.parser === 'function') return settings.parser;

    const parserName = settings.parser;
    assert(typeof parserName === 'string');

    const parsers = extractParsers(settings.plugins);
    const parser = parsers.get(parserName);
    try {
        assert(parser);
    } catch {
        // lazy assertion for better error message
        assert(parser, `Parser "${parserName}" not found among available parsers: ${[...parsers.keys()].join(', ')}`);
    }
    return parser;
}

function* parsers(plugins: Plugin[]): Iterable<[string, Parser | DocumentParser]> {
    for (const plugin of plugins) {
        if (!plugin.parsers) continue;
        for (const parser of plugin.parsers) {
            yield [parser.name, parser] as const;
        }
    }
}

function mapPlugins(plugins: Exclude<CSpellSettingsI['plugins'], undefined>): Map<string, Parser | DocumentParser> {
    return new Map(parsers(plugins));
}

function extractParsers(plugins: CSpellSettingsI['plugins']): Map<string, Parser | DocumentParser> {
    if (!plugins || !plugins.length) return emptyParserMap;

    return parserCache.getOrInsertComputed(plugins, mapPlugins);
}

export const __testing__: {
    mergeObjects: typeof mergeObjects;
} = {
    mergeObjects,
};
