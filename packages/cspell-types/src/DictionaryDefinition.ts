import type { DictionaryInformation } from './DictionaryInformation.js';
import type { InlineDictionary } from './InlineDictionary.js';

export type DictionaryDefinition =
    | DictionaryDefinitionPreferred
    | DictionaryDefinitionCustom
    | DictionaryDefinitionAugmented
    | DictionaryDefinitionInline
    | DictionaryDefinitionSimple
    | DictionaryDefinitionAlternate
    | DictionaryDefinitionLegacy;

export type DictionaryFileTypes = 'S' | 'W' | 'C' | 'T';

export interface DictionaryDefinitionBase {
    /**
     * This is the name of a dictionary.
     *
     * Name Format:
     * - Must contain at least 1 number or letter.
     * - Spaces are allowed.
     * - Leading and trailing space will be removed.
     * - Names ARE case-sensitive.
     * - Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.
     */
    name: DictionaryId;

    /**
     * Optional description of the contents / purpose of the dictionary.
     */
    description?: string | undefined;

    /** Replacement pairs. */
    repMap?: ReplaceMap | undefined;

    /** Use Compounds. */
    useCompounds?: boolean | undefined;

    /**
     * Indicate that suggestions should not come from this dictionary.
     * Words in this dictionary are considered correct, but will not be
     * used when making spell correction suggestions.
     *
     * Note: if a word is suggested by another dictionary, but found in
     * this dictionary, it will be removed from the set of
     * possible suggestions.
     */
    noSuggest?: boolean | undefined;

    /**
     * Used to specify the type of dictionary being referenced.
     * Values:
     * - `words` - (default) A dictionary containing words.
     * - `flag-words` - A dictionary containing flag words. Words found in the dictionary will be treated like `flagWords`.
     * - `ignore-words` - A dictionary containing words to ignore.
     *    This is the same as setting `noSuggest` to `true`.
     * - `suggest-words` - A dictionary containing suggested word corrections. Words found in the
     *    dictionary will be treated like `suggestWords`.
     * @since 10.3.0
     */
    kind?: DictionaryKind | undefined;

    /**
     * Some dictionaries may contain forbidden words to prevent compounding from generating
     * words that are not valid in the language. These are often
     * words that are used in other languages or might be generated through compounding.
     * This setting allows flagged words to be ignored when checking the dictionary.
     * The effect is similar to the word not being in the dictionary.
     */
    ignoreForbiddenWords?: boolean | undefined;

    /**
     * Type of file:
     * - S - single word per line,
     * - W - each line can contain one or more words separated by space,
     * - C - each line is treated like code (Camel Case is allowed),
     * - T - a trie file, such as one built by `cspell-tools`.
     *
     * Default is S.
     *
     * C is the slowest to load due to the need to split each line based upon code splitting rules.
     *
     * Note: this setting does not apply to inline dictionaries.
     * Files with `.trie` or `.btrie` in their name are always read as T.
     *
     * @default "S"
     */
    type?: DictionaryFileTypes | undefined;

    /**
     * Strip case and accents to allow for case insensitive searches and
     * words without accents.
     *
     * Note: this setting only applies to word lists. It has no-impact on trie
     * dictionaries.
     *
     * @default true
     */
    supportNonStrictSearches?: boolean | undefined;
}

export interface DictionaryDefinitionPreferred extends DictionaryDefinitionBase {
    /**
     * Path or url to the dictionary file.
     */
    path: DictionaryPath;

    /**
     * An alternative path to a bTrie dictionary file.
     * It will be used in place of `path` if the version of CSpell being used
     * supports btrie files.
     * @since 9.6.0
     */
    btrie?: DictionaryPathToBTrie | undefined;

    /**
     * Only for legacy dictionary definitions.
     * @deprecated true
     * @deprecationMessage Use {@link path} instead.
     * @hidden
     */
    file?: undefined;
}

interface HiddenPaths {
    /**
     * @hide
     */
    path?: string | undefined;

    /**
     * @hide
     */
    btrie?: string | undefined;

    /**
     * @hide
     */
    file?: undefined;
}

interface DictionaryDefinitionBaseWithPathsHidden extends DictionaryDefinitionBase, HiddenPaths {}

/**
 * An Empty Dictionary Definition
 */
export interface DictionaryDefinitionSimple extends DictionaryDefinitionBaseWithPathsHidden {
    /**
     * @hide
     */
    repMap?: ReplaceMap | undefined;

    /**
     * @hide
     */
    useCompounds?: boolean | undefined;

    /**
     * @hide
     */
    noSuggest?: boolean | undefined;

    /**
     * @hide
     */
    kind?: DictionaryKind | undefined;

    /**
     * @hide
     */
    ignoreForbiddenWords?: boolean | undefined;

    /**
     * @hide
     */
    type?: DictionaryFileTypes | undefined;
}

/**
 * Used to provide extra data related to the dictionary
 */
export interface DictionaryDefinitionAugmented extends DictionaryDefinitionPreferred {
    dictionaryInformation?: DictionaryInformation;
}

interface HiddenFields {
    /**
     * Not used
     * @hide
     */
    path?: undefined;

    /**
     * Not used
     * @hide
     */
    btrie?: string | undefined;

    /**
     * Not used
     * @hide
     */
    file?: undefined;

    /**
     * Not used
     * @hide
     */
    type?: undefined;

    /**
     * Use `ignoreWords` instead.
     * @hide
     */
    noSuggest?: undefined;

    /**
     * @hide
     */
    kind?: DictionaryKind | undefined;

    /**
     * Not used
     * @hide
     */
    ignoreForbiddenWords?: undefined;

    /**
     * Not used
     * @hide
     */
    useCompounds?: undefined;

    /**
     * @hide
     */
    repMap?: undefined;
}

/**
 * Inline Dictionary Definition
 *
 * All words are defined inline.
 */
type DictionaryDefinitionInlineBase = Omit<DictionaryDefinitionBase, keyof HiddenFields> &
    HiddenFields &
    InlineDictionary;

export interface DictionaryDefinitionInlineWords
    extends DictionaryDefinitionInlineBase, Required<Pick<InlineDictionary, 'words'>> {
    words: string[];
}

export interface DictionaryDefinitionInlineFlagWords
    extends DictionaryDefinitionInlineBase, Required<Pick<InlineDictionary, 'flagWords'>> {
    flagWords: string[];
}

export interface DictionaryDefinitionInlineIgnoreWords
    extends DictionaryDefinitionInlineBase, Required<Pick<InlineDictionary, 'ignoreWords'>> {
    ignoreWords: string[];
}

export interface DictionaryDefinitionInlineSuggestWords
    extends DictionaryDefinitionInlineBase, Required<Pick<InlineDictionary, 'suggestWords'>> {
    suggestWords: string[];
}

/**
 * Inline Dictionary Definitions
 * @since 6.23.0
 */
export type DictionaryDefinitionInline =
    | DictionaryDefinitionInlineWords
    | DictionaryDefinitionInlineIgnoreWords
    | DictionaryDefinitionInlineFlagWords
    | DictionaryDefinitionInlineSuggestWords;

/**
 * Only for legacy dictionary definitions.
 * @deprecated true
 * @deprecationMessage Use {@link DictionaryDefinitionPreferred} instead.
 * This will be removed in a future release.
 */
export interface DictionaryDefinitionAlternate extends DictionaryDefinitionBase, Omit<HiddenPaths, 'file'> {
    /**
     * Path to the file, only for legacy dictionary definitions.
     * @deprecated true
     * @deprecationMessage Use `path` instead.
     */
    file: DictionaryPath;

    /**
     * @hidden
     */
    suggestionEditCosts?: undefined;
}
/**
 * @deprecated true
 * @deprecationMessage Use {@link DictionaryDefinitionPreferred} instead.
 * This will be removed in a future release.
 * @hidden
 */
export interface DictionaryDefinitionLegacy extends DictionaryDefinitionBase, Omit<HiddenPaths, 'file' | 'path'> {
    /** Path to the file, if undefined the path to the extension dictionaries is assumed. */
    path?: FsDictionaryPath;
    /**
     * File name.
     * @deprecated true
     * @deprecationMessage Use {@link path} instead.
     */
    file: FsDictionaryPath;
    /**
     * Type of file:
     * - S - single word per line,
     * - W - each line can contain one or more words separated by space,
     * - C - each line is treated like code (Camel Case is allowed),
     * - T - a trie file, such as one built by `cspell-tools`.
     *
     * Default is S.
     *
     * C is the slowest to load due to the need to split each line based upon code splitting rules.
     * @default "S"
     */
    type?: DictionaryFileTypes;

    /**
     * @hidden
     */
    suggestionEditCosts?: undefined;
}
/**
 * Specifies the scope of a dictionary.
 */
export type CustomDictionaryScope = 'user' | 'workspace' | 'folder';
/**
 * For Defining Custom dictionaries. They are generally scoped to a
 * `user`, `workspace`, or `folder`.
 * When `addWords` is true, indicates that the spell checker can add words
 * to the file.
 *
 * Note: only plain text files with one word per line are supported at this moment.
 */
export interface DictionaryDefinitionCustom extends DictionaryDefinitionPreferred {
    /**
     * A file path or url to a custom dictionary file.
     */
    path: CustomDictionaryPath;

    /**
     * Defines the scope for when words will be added to the dictionary.
     *
     * Scope values: `user`, `workspace`, `folder`.
     */
    scope?: CustomDictionaryScope | CustomDictionaryScope[];

    /**
     * When `true`, let's the spell checker know that words can be added to this dictionary.
     */
    addWords: boolean;
}

/**
 * This is the name of a dictionary.
 *
 * Name Format:
 * - Must contain at least 1 number or letter.
 * - Spaces are allowed.
 * - Leading and trailing space will be removed.
 * - Names ARE case-sensitive.
 * - Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.
 *
 * @pattern ^(?=[^!*,;{}[\]~\n]+$)(?=(.*\w)).+$
 */
export type DictionaryId = string;

export type ReplaceEntry = [string, string];
export type ReplaceMap = ReplaceEntry[];

/**
 * A File System Path. Relative paths are relative to the configuration file.
 */
export type FsDictionaryPath = string;

/**
 * A File System Path to a dictionary file.
 * Pattern: `^.*\.(?:txt|trie|btrie|dic)(?:\.gz)?$`
 */
export type DictionaryPath = string;

/**
 * A File System Path to a dictionary file.
 * Pattern: `^.*\.(?:btrie)(?:\.gz)?$`
 * @since 9.6.0
 */
export type DictionaryPathToBTrie = string;

/**
 * A path or url to a custom dictionary file.
 */
export type CustomDictionaryPath = string;

/**
 * Reference to a dictionary by name.
 * One of:
 * - {@link DictionaryRef}
 * - {@link DictionaryNegRef}
 */
export type DictionaryReference = DictionaryRef | DictionaryNegRef;
/**
 * This a reference to a named dictionary.
 * It is expected to match the name of a dictionary.
 */
export type DictionaryRef = DictionaryId;
/**
 * This a negative reference to a named dictionary.
 *
 * It is used to exclude or include a dictionary by name.
 *
 * The reference starts with 1 or more `!`.
 * - `!<dictionary_name>` - Used to exclude the dictionary matching `<dictionary_name>`.
 * - `!!<dictionary_name>` - Used to re-include a dictionary matching `<dictionary_name>`.
 *    Overrides `!<dictionary_name>`.
 * - `!!!<dictionary_name>` - Used to exclude a dictionary matching `<dictionary_name>`.
 *    Overrides `!!<dictionary_name>`.
 *
 * @pattern ^(?=!+[^!*,;{}[\]~\n]+$)(?=(.*\w)).+$
 */
export type DictionaryNegRef = string;

export type DictionaryKindWords = 'words';
export type DictionaryKindFlagWords = 'flag-words';
export type DictionaryKindIgnoreWords = 'ignore-words';
export type DictionaryKindSuggestWords = 'suggest-words';

/**
 * The kind of dictionary.
 *
 * Used to specify the type of dictionary being referenced.
 *
 * Values:
 * - `words` - A dictionary containing words.
 * - `flag-words` - A dictionary containing flag words.
 * - `ignore-words` - A dictionary containing words to ignore.
 * - `suggest-words` - A dictionary containing suggested word corrections.
 */
export type DictionaryKind =
    DictionaryKindWords | DictionaryKindFlagWords | DictionaryKindIgnoreWords | DictionaryKindSuggestWords;
