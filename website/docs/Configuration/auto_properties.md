---
# AUTO-GENERATED ALL CHANGES WILL BE LOST
# See `_scripts/extract-properties.mts`
title: Properties
slug: properties
toc_max_heading_level: 5
sidebar_position: 1
sidebar_label: Properties
format: md
---

# CSpell Configuration

## Settings

| Field                                                          | Type                                                                      | Description                                                                                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [$schema](#settings--schema)                                   | `string`                                                                  | Url to JSON Schema                                                                                                                                                   |
| [allowCompoundWords](#settings-allowcompoundwords)             | `boolean`                                                                 | True to enable compound word checking.                                                                                                                               |
| [cache](#settings-cache)                                       | [`CacheSettings`](#cachesettings)                                         | Define cache settings.                                                                                                                                               |
| [caseSensitive](#settings-casesensitive)                       | `boolean`                                                                 | Determines if words must match case and accent rules.                                                                                                                |
| [description](#settings-description)                           | `string`                                                                  | Optional description of configuration.                                                                                                                               |
| [dictionaries](#settings-dictionaries)                         | [`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`         | Optional list of dictionaries to use. Each entry should match the name of the dictionary.                                                                            |
| [dictionaryDefinitions](#settings-dictionarydefinitions)       | [`DictionaryDefinition`](#dictionarydefinition)&ZeroWidthSpace;`[]`       | Define additional available dictionaries.                                                                                                                            |
| [enabled](#settings-enabled)                                   | `boolean`                                                                 | Is the spell checker enabled.                                                                                                                                        |
| [enabledFileTypes](#settings-enabledfiletypes)                 | `object`                                                                  | Enable / Disable checking file types (languageIds).                                                                                                                  |
| [enabledLanguageIds](#settings-enabledlanguageids)             | [`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`               | Specify a list of file types to spell check. It is better to use  [Settings.enabledFileTypes](#settings-enabledfiletypes)  to Enable / Disable checking files types. |
| [enableFiletypes](#settings-enablefiletypes)                   | [`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`               | Enable / Disable checking file types (languageIds).                                                                                                                  |
| [enableGlobDot](#settings-enableglobdot)                       | `boolean`                                                                 | Enable scanning files and directories beginning with `.` (period).                                                                                                   |
| [engines](#settings-engines)                                   | [`CompatibleEngineVersions`](#compatibleengineversions)                   | Specify compatible engine versions.                                                                                                                                  |
| [failFast](#settings-failfast)                                 | `boolean`                                                                 | Exit with non-zero code as soon as an issue/error is encountered (useful for CI or git hooks)                                                                        |
| [features](#settings-features)                                 | [`Features`](#features)                                                   | Configure CSpell features.                                                                                                                                           |
| [files](#settings-files)                                       | [`Glob`](#glob)&ZeroWidthSpace;`[]`                                       | Glob patterns of files to be checked.                                                                                                                                |
| [flagWords](#settings-flagwords)                               | `string`&ZeroWidthSpace;`[]`                                              | List of words to always be considered incorrect. Words found in `flagWords` override `words`.                                                                        |
| [gitignoreRoot](#settings-gitignoreroot)                       | [`FsPath`](#fspath)<br/>[`FsPath`](#fspath)&ZeroWidthSpace;`[]`           | Tells the spell checker to stop searching for `.gitignore` files when it reaches a matching root.                                                                    |
| [globRoot](#settings-globroot)                                 | [`FSPathResolvable`](#fspathresolvable)                                   | The folder that the globs in this configuration are relative to.                                                                                                     |
| [id](#settings-id)                                             | `string`                                                                  | Optional identifier.                                                                                                                                                 |
| [ignorePathPresets](#settings-ignorepathpresets)               | [`IgnorePathPresets`](#ignorepathpresets)                                 | Skip well-known files that are not meant to be spell checked, such as git's own files and nested git worktrees.                                                      |
| [ignorePaths](#settings-ignorepaths)                           | [`Glob`](#glob)&ZeroWidthSpace;`[]`                                       | Glob patterns of files to be ignored.                                                                                                                                |
| [ignoreRandomStrings](#settings-ignorerandomstrings)           | `boolean`                                                                 | Ignore sequences of characters that look like random strings.                                                                                                        |
| [ignoreRegExpList](#settings-ignoreregexplist)                 | [`RegExpPatternList`](#regexppatternlist)                                 | List of regular expression patterns or pattern names to exclude from spell checking.                                                                                 |
| [ignoreWords](#settings-ignorewords)                           | `string`&ZeroWidthSpace;`[]`                                              | List of words to be ignored. An ignored word will not show up as an error, even if it is                                                                             |
| [import](#settings-import)                                     | [`FsPath`](#fspath)<br/>[`FsPath`](#fspath)&ZeroWidthSpace;`[]`           | Allows this configuration to inherit configuration for one or more other files.                                                                                      |
| [includeRegExpList](#settings-includeregexplist)               | [`RegExpPatternList`](#regexppatternlist)                                 | List of regular expression patterns or defined pattern names to match for spell checking.                                                                            |
| [language](#settings-language)                                 | [`LocaleId`](#localeid)                                                   | Current active spelling language. This specifies the language locale to use in choosing the                                                                          |
| [languageId](#settings-languageid)                             | [`MatchingFileType`](#matchingfiletype)                                   | Forces the spell checker to assume a given language id. Used mainly as an Override.                                                                                  |
| [languageSettings](#settings-languagesettings)                 | [`LanguageSetting`](#languagesetting)&ZeroWidthSpace;`[]`                 | Additional settings for individual languages.                                                                                                                        |
| [loadDefaultConfiguration](#settings-loaddefaultconfiguration) | `boolean`                                                                 | By default, the bundled dictionary configurations are loaded. Explicitly setting this to `false`                                                                     |
| [maxDuplicateProblems](#settings-maxduplicateproblems)         | `number`                                                                  | The maximum number of times the same word can be flagged as an error in a file.                                                                                      |
| [maxFileSize](#settings-maxfilesize)                           | `number \| string`                                                        | The Maximum size of a file to spell check. This is used to prevent spell checking very large files.                                                                  |
| [maxNumberOfProblems](#settings-maxnumberofproblems)           | `number`                                                                  | The maximum number of problems to report in a file.                                                                                                                  |
| [minRandomLength](#settings-minrandomlength)                   | `number`                                                                  | The minimum length of a random string to be ignored.                                                                                                                 |
| [minWordLength](#settings-minwordlength)                       | `number`                                                                  | The minimum length of a word before checking it against a dictionary.                                                                                                |
| [name](#settings-name)                                         | `string`                                                                  | Optional name of configuration.                                                                                                                                      |
| [noConfigSearch](#settings-noconfigsearch)                     | `boolean`                                                                 | Prevents searching for local configuration when checking individual documents.                                                                                       |
| [noSuggestDictionaries](#settings-nosuggestdictionaries)       | [`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`         | Optional list of dictionaries that will not be used for suggestions.                                                                                                 |
| [numSuggestions](#settings-numsuggestions)                     | `number`                                                                  | Number of suggestions to make.                                                                                                                                       |
| [overrides](#settings-overrides)                               | [`OverrideSettings`](#overridesettings)&ZeroWidthSpace;`[]`               | Overrides are used to apply settings for specific files in your project.                                                                                             |
| [patterns](#settings-patterns)                                 | [`RegExpPatternDefinition`](#regexppatterndefinition)&ZeroWidthSpace;`[]` | Defines a list of patterns that can be used with the  [ignoreRegExpList](#settings-ignoreregexplist)  and                                                            |
| [pnpFiles](#settings-pnpfiles)                                 | `string`&ZeroWidthSpace;`[]`                                              | The PnP files to search for. Note: `.mjs` files are not currently supported.                                                                                         |
| [readonly](#settings-readonly)                                 | `boolean`                                                                 | Indicate that the configuration file should not be modified.                                                                                                         |
| [reporters](#settings-reporters)                               | [`ReporterSettings`](#reportersettings)&ZeroWidthSpace;`[]`               | Define which reports to use.                                                                                                                                         |
| [showStatus](#settings-showstatus)                             | `boolean`                                                                 | Show status.                                                                                                                                                         |
| [softWordBreakDefinitions](#settings-softwordbreakdefinitions) | [`SoftWordBreakDefinitions`](#softwordbreakdefinitions)                   | Defines a set of word break rules that can be used for text segmentation.                                                                                            |
| [softWordBreaks](#settings-softwordbreaks)                     | [`SoftWordBreaks`](#softwordbreaks)                                       | Allows enabling or disabling soft word break rules by name.                                                                                                          |
| [spellCheckDelayMs](#settings-spellcheckdelayms)               | `number`                                                                  | Delay in ms after a document has changed before checking it for spelling errors.                                                                                     |
| [substitutionDefinitions](#settings-substitutiondefinitions)   | [`SubstitutionDefinitions`](#substitutiondefinitions)                     | The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking.                        |
| [substitutions](#settings-substitutions)                       | [`Substitutions`](#substitutions)                                         | The set of substitutions to apply to a document before spell checking.                                                                                               |
| [suggestionNumChanges](#settings-suggestionnumchanges)         | `number`                                                                  | The maximum number of changes allowed on a word to be considered a suggestions.                                                                                      |
| [suggestionsTimeout](#settings-suggestionstimeout)             | `number`                                                                  | The maximum amount of time in milliseconds to generate suggestions for a word.                                                                                       |
| [suggestWords](#settings-suggestwords)                         | `string`&ZeroWidthSpace;`[]`                                              | A list of suggested replacements for words.                                                                                                                          |
| [unknownWords](#settings-unknownwords)                         | [`UnknownWordsChoices`](#unknownwordschoices)                             | Controls how unknown words are handled.                                                                                                                              |
| [useGitignore](#settings-usegitignore)                         | `boolean`                                                                 | Tells the spell checker to load `.gitignore` files and skip files that match the globs in the `.gitignore` files found.                                              |
| [useIntlWordSegmentation](#settings-useintlwordsegmentation)   | `boolean`                                                                 | Enables locale-sensitive text segmentation to support languages like Japanese, Chinese, Thai, Lao, Khmer, Myanmar, etc.                                              |
| [usePnP](#settings-usepnp)                                     | `boolean`                                                                 | Packages managers like Yarn 2 use a `.pnp.cjs` file to assist in loading                                                                                             |
| [userWords](#settings-userwords)                               | `string`&ZeroWidthSpace;`[]`                                              | Words to add to global dictionary -- should only be in the user config file.                                                                                         |
| [validateDirectives](#settings-validatedirectives)             | `boolean`                                                                 | Verify that the in-document directives are correct.                                                                                                                  |
| [version](#settings-version)                                   | [`Version`](#version)                                                     | Configuration format version of the settings file.                                                                                                                   |
| [vfs](#settings-vfs)                                           | [`CSpellVFS`](#cspellvfs)                                                 | Files to add to the CSpell Virtual File System.                                                                                                                      |
| [words](#settings-words)                                       | `string`&ZeroWidthSpace;`[]`                                              | List of words to be considered correct.                                                                                                                              |

### Settings Fields

---

#### `$schema` {#settings--schema}

<dl>

<dt>Description</dt>
<dd>

Url to JSON Schema

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `allowCompoundWords` {#settings-allowcompoundwords}

<dl>

<dt>Description</dt>
<dd>

True to enable compound word checking.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `cache` {#settings-cache}

<dl>

<dt>Description</dt>
<dd>

Define cache settings.

</dd>

<dt>Type</dt>
<dd>

[`CacheSettings`](#cachesettings)

</dd>

</dl>

---

#### `caseSensitive` {#settings-casesensitive}

<dl>

<dt>Description</dt>
<dd>

Determines if words must match case and accent rules.

See [Case Sensitivity](https://cspell.org/docs/case-sensitive/) for more details.

- `false` - Case is ignored and accents can be missing on the entire word.
  Incorrect accents or partially missing accents will be marked as incorrect.
- `true` - Case and accents are enforced.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `description` {#settings-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of configuration.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `dictionaries` {#settings-dictionaries}

<dl>

<dt>Description</dt>
<dd>

Optional list of dictionaries to use. Each entry should match the name of the dictionary.

To remove a dictionary from the list, add `!` before the name.

For example, `!typescript` will turn off the dictionary with the name `typescript`.

See the [Dictionaries](https://cspell.org/docs/dictionaries/)
and [Custom Dictionaries](https://cspell.org/docs/dictionaries/custom-dictionaries/) for more details.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `dictionaryDefinitions` {#settings-dictionarydefinitions}

<dl>

<dt>Description</dt>
<dd>

Define additional available dictionaries.

For example, you can use the following to add a custom dictionary:

```json
"dictionaryDefinitions": [
  { "name": "custom-words", "path": "./custom-words.txt"}
],
"dictionaries": ["custom-words"]
```

</dd>

<dt>Type</dt>
<dd>

[`DictionaryDefinition`](#dictionarydefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `enabled` {#settings-enabled}

<dl>

<dt>Description</dt>
<dd>

Is the spell checker enabled.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `enabledFileTypes` {#settings-enabledfiletypes}

<dl>

<dt>Description</dt>
<dd>

Enable / Disable checking file types (languageIds).

This setting replaces:  [Settings.enabledLanguageIds](#settings-enabledlanguageids)  and  [Settings.enableFiletypes](#settings-enablefiletypes) .

A Value of:

- `true` - enable checking for the file type
- `false` - disable checking for the file type

A file type of `*` is a wildcard that enables all file types.

**Example: enable all file types**

| File Type | Enabled | Comment                          |
| --------- | ------- | -------------------------------- |
| `*`       | `true`  | Enable all file types.           |
| `json`    | `false` | Disable checking for json files. |

</dd>

<dt>Type</dt>
<dd>

`object`

</dd>

<dt>Since</dt>
<dd>

8.8.1

</dd>

</dl>

---

#### `enabledLanguageIds` {#settings-enabledlanguageids}

<dl>

<dt>Description</dt>
<dd>

Specify a list of file types to spell check. It is better to use  [Settings.enabledFileTypes](#settings-enabledfiletypes)  to Enable / Disable checking files types.

</dd>

<dt>Type</dt>
<dd>

[`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `enableFiletypes` {#settings-enablefiletypes}

<dl>

<dt>Description</dt>
<dd>

Enable / Disable checking file types (languageIds).

These are in addition to the file types specified by  [Settings.enabledLanguageIds](#settings-enabledlanguageids) .
To disable a language, prefix with `!` as in `!json`.

**Example: individual file types**

```
jsonc       // enable checking for jsonc
!json       // disable checking for json
kotlin      // enable checking for kotlin
```

**Example: enable all file types**

```
*           // enable checking for all file types
!json       // except for json
```

</dd>

<dt>Type</dt>
<dd>

[`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `enableGlobDot` {#settings-enableglobdot}

<dl>

<dt>Description</dt>
<dd>

Enable scanning files and directories beginning with `.` (period).

By default, CSpell does not scan `hidden` files.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `engines` {#settings-engines}

<dl>

<dt>Description</dt>
<dd>

Specify compatible engine versions.

This allows dictionaries and other components to specify the versions of engines (like cspell) they are compatible with.

It does not enforce compatibility, it is up to the client to use this information as needed.

</dd>

<dt>Type</dt>
<dd>

[`CompatibleEngineVersions`](#compatibleengineversions)

</dd>

<dt>Since</dt>
<dd>

9.6.3

</dd>

</dl>

---

#### `failFast` {#settings-failfast}

<dl>

<dt>Description</dt>
<dd>

Exit with non-zero code as soon as an issue/error is encountered (useful for CI or git hooks)

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `features` {#settings-features}

<dl>

<dt>Description</dt>
<dd>

Configure CSpell features.

</dd>

<dt>Type</dt>
<dd>

[`Features`](#features)

</dd>

<dt>Since</dt>
<dd>

5.16.0

</dd>

</dl>

---

#### `files` {#settings-files}

<dl>

<dt>Description</dt>
<dd>

Glob patterns of files to be checked.

Glob patterns are relative to the `globRoot` of the configuration file that defines them.

</dd>

<dt>Type</dt>
<dd>

[`Glob`](#glob)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `flagWords` {#settings-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `gitignoreRoot` {#settings-gitignoreroot}

<dl>

<dt>Description</dt>
<dd>

Tells the spell checker to stop searching for `.gitignore` files when it reaches a matching root.

</dd>

<dt>Type</dt>
<dd>

[`FsPath`](#fspath)<br/>[`FsPath`](#fspath)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `globRoot` {#settings-globroot}

<dl>

<dt>Description</dt>
<dd>

The folder that the globs in this configuration are relative to.

Default: the folder that holds this configuration file, with these exceptions:

- A configuration file directly in a `.config` or `.vscode` folder: the folder that holds `.config` or `.vscode`.
- A configuration file with version 0.1: `${root}` when `--root` or `CSPELL_ROOT` is specified, or else `${cwd}`.

A relative path is relative to the folder that holds this configuration file.

Special values:

- `${root}` - the folder specified with `--root` or the `CSPELL_ROOT` environment variable, or else the
  current working directory. Use it rather than `${cwd}` in most cases.
- `${cwd}` - the current working directory, even when `--root` or `CSPELL_ROOT` is specified.
- `.` - the folder that holds this configuration file.

Setting `globRoot` does not change the glob root of imported configurations.

</dd>

<dt>Type</dt>
<dd>

[`FSPathResolvable`](#fspathresolvable)

</dd>

</dl>

---

#### `id` {#settings-id}

<dl>

<dt>Description</dt>
<dd>

Optional identifier.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignorePathPresets` {#settings-ignorepathpresets}

<dl>

<dt>Description</dt>
<dd>

Skip well-known files that are not meant to be spell checked, such as git's own files and nested git worktrees.

Each preset is enabled with `true` and disabled with `false`. A preset that is not set keeps its default.

Example: check git's own files again.

```json
"ignorePathPresets": { "git": false }
```

</dd>

<dt>Type</dt>
<dd>

[`IgnorePathPresets`](#ignorepathpresets)

</dd>

<dt>Since</dt>
<dd>

10.5.0

</dd>

</dl>

---

#### `ignorePaths` {#settings-ignorepaths}

<dl>

<dt>Description</dt>
<dd>

Glob patterns of files to be ignored.

Glob patterns are relative to the  [globRoot](#settings-globroot)  of the configuration file that defines them.

The default is `[]`.
Separately, the `cspell` command line skips `node_modules/**` unless `--exclude` is specified.

</dd>

<dt>Type</dt>
<dd>

[`Glob`](#glob)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `ignoreRandomStrings` {#settings-ignorerandomstrings}

<dl>

<dt>Description</dt>
<dd>

Ignore sequences of characters that look like random strings.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `ignoreRegExpList` {#settings-ignoreregexplist}

<dl>

<dt>Description</dt>
<dd>

List of regular expression patterns or pattern names to exclude from spell checking.

Example: `["href"]` - to exclude html href pattern.

Regular expressions use JavaScript regular expression syntax.

Example: to ignore ALL-CAPS words

JSON

```json
"ignoreRegExpList": ["/\\b[A-Z]+\\b/g"]
```

YAML

```yaml
ignoreRegExpList:
  - >-
   /\b[A-Z]+\b/g
```

By default, several patterns are excluded. See
[Configuration](https://cspell.org/configuration/patterns) for more details.

While you can create your own patterns, you can also leverage several patterns that are
[built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternList`](#regexppatternlist)

</dd>

</dl>

---

#### `ignoreWords` {#settings-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `import` {#settings-import}

<dl>

<dt>Description</dt>
<dd>

Allows this configuration to inherit configuration for one or more other files.

See [Importing / Extending Configuration](https://cspell.org/configuration/imports/) for more details.

</dd>

<dt>Type</dt>
<dd>

[`FsPath`](#fspath)<br/>[`FsPath`](#fspath)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `includeRegExpList` {#settings-includeregexplist}

<dl>

<dt>Description</dt>
<dd>

List of regular expression patterns or defined pattern names to match for spell checking.

If this property is defined, only text matching the included patterns will be checked.

While you can create your own patterns, you can also leverage several patterns that are
[built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternList`](#regexppatternlist)

</dd>

</dl>

---

#### `language` {#settings-language}

<dl>

<dt>Description</dt>
<dd>

Current active spelling language. This specifies the language locale to use in choosing the
general dictionary.

For example:

- "en-GB" for British English.
- "en,nl" to enable both English and Dutch.

</dd>

<dt>Type</dt>
<dd>

[`LocaleId`](#localeid)

</dd>

</dl>

---

#### `languageId` {#settings-languageid}

<dl>

<dt>Description</dt>
<dd>

Forces the spell checker to assume a given language id. Used mainly as an Override.

</dd>

<dt>Type</dt>
<dd>

[`MatchingFileType`](#matchingfiletype)

</dd>

</dl>

---

#### `languageSettings` {#settings-languagesettings}

<dl>

<dt>Description</dt>
<dd>

Additional settings for individual languages.

See [Language Settings](https://cspell.org/configuration/language-settings/) for more details.

</dd>

<dt>Type</dt>
<dd>

[`LanguageSetting`](#languagesetting)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `loadDefaultConfiguration` {#settings-loaddefaultconfiguration}

<dl>

<dt>Description</dt>
<dd>

By default, the bundled dictionary configurations are loaded. Explicitly setting this to `false`
will prevent ALL default configuration from being loaded.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `maxDuplicateProblems` {#settings-maxduplicateproblems}

<dl>

<dt>Description</dt>
<dd>

The maximum number of times the same word can be flagged as an error in a file.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `maxFileSize` {#settings-maxfilesize}

<dl>

<dt>Description</dt>
<dd>

The Maximum size of a file to spell check. This is used to prevent spell checking very large files.

The value can be number or a string formatted `<number>[units]`, number with optional units.

Supported units:

- K, KB - value \* 1024
- M, MB - value \* 2^20
- G, GB - value \* 2^30

Special values:

- `0` - has the effect of removing the limit.

Examples:

- `1000000` - 1 million bytes
- `1000K` or `1000KB` - 1 thousand kilobytes
- `0.5M` or `0.5MB` - 0.5 megabytes

default: no limit

</dd>

<dt>Type</dt>
<dd>

`number | string`

</dd>

<dt>Since</dt>
<dd>

9.4.0

</dd>

</dl>

---

#### `maxNumberOfProblems` {#settings-maxnumberofproblems}

<dl>

<dt>Description</dt>
<dd>

The maximum number of problems to report in a file.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `minRandomLength` {#settings-minrandomlength}

<dl>

<dt>Description</dt>
<dd>

The minimum length of a random string to be ignored.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `minWordLength` {#settings-minwordlength}

<dl>

<dt>Description</dt>
<dd>

The minimum length of a word before checking it against a dictionary.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `name` {#settings-name}

<dl>

<dt>Description</dt>
<dd>

Optional name of configuration.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `noConfigSearch` {#settings-noconfigsearch}

<dl>

<dt>Description</dt>
<dd>

Prevents searching for local configuration when checking individual documents.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `noSuggestDictionaries` {#settings-nosuggestdictionaries}

<dl>

<dt>Description</dt>
<dd>

Optional list of dictionaries that will not be used for suggestions.
Words in these dictionaries are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
one of these dictionaries, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `numSuggestions` {#settings-numsuggestions}

<dl>

<dt>Description</dt>
<dd>

Number of suggestions to make.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `overrides` {#settings-overrides}

<dl>

<dt>Description</dt>
<dd>

Overrides are used to apply settings for specific files in your project.

For example:

```javascript
"overrides": [
  // Force `*.hrr` and `*.crr` files to be treated as `cpp` files:
  {
    "filename": "**/{*.hrr,*.crr}",
    "languageId": "cpp"
  },
  // Force `*.txt` to use the Dutch dictionary (Dutch dictionary needs to be installed separately):
  {
    "language": "nl",
    "filename": "**/dutch/**/*.txt"
  }
]
```

</dd>

<dt>Type</dt>
<dd>

[`OverrideSettings`](#overridesettings)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `patterns` {#settings-patterns}

<dl>

<dt>Description</dt>
<dd>

Defines a list of patterns that can be used with the  [ignoreRegExpList](#settings-ignoreregexplist)  and
[includeRegExpList](#settings-includeregexplist)  options.

For example:

```javascript
"ignoreRegExpList": ["comments"],
"patterns": [
  {
    "name": "comment-single-line",
    "pattern": "/#.*/g"
  },
  {
    "name": "comment-multi-line",
    "pattern": "/(?:\\/\\*[\\s\\S]*?\\*\\/)/g"
  },
  // You can also combine multiple named patterns into one single named pattern
  {
    "name": "comments",
    "pattern": ["comment-single-line", "comment-multi-line"]
  }
]
```

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternDefinition`](#regexppatterndefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `pnpFiles` {#settings-pnpfiles}

<dl>

<dt>Description</dt>
<dd>

The PnP files to search for. Note: `.mjs` files are not currently supported.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `readonly` {#settings-readonly}

<dl>

<dt>Description</dt>
<dd>

Indicate that the configuration file should not be modified.
This is used to prevent tools like the VS Code Spell Checker from
modifying the file to add words and other configuration.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `reporters` {#settings-reporters}

<dl>

<dt>Description</dt>
<dd>

Define which reports to use.
`default` - is a special name for the default cli reporter.

Examples:

- `["default"]` - to use the default reporter
- `["@cspell/cspell-json-reporter"]` - use the cspell JSON reporter.
- `[["@cspell/cspell-json-reporter", { "outFile": "out.json" }]]`
- `[ "default", ["@cspell/cspell-json-reporter", { "outFile": "out.json" }]]` - Use both the default reporter and the cspell-json-reporter.

</dd>

<dt>Type</dt>
<dd>

[`ReporterSettings`](#reportersettings)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `showStatus` {#settings-showstatus}

<dl>

<dt>Description</dt>
<dd>

Show status.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `softWordBreakDefinitions` {#settings-softwordbreakdefinitions}

<dl>

<dt>Description</dt>
<dd>

Defines a set of word break rules that can be used for text segmentation.

Soft word breaks are done through injecting soft-hyphens at the appropriate positions in the text before spell checking.

This allows for word breaks that might not be captured by the camel case detection.

Note: soft-hyphens are removed before checking the word against the dictionaries.

For example, if there is a soft-hyphen (represented by a `|`) injected between `error` and `code`
`error|code`, the following words would be checked against
the dictionaries: `errorcode`, `error`, and `code`.

</dd>

<dt>Type</dt>
<dd>

[`SoftWordBreakDefinitions`](#softwordbreakdefinitions)

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

#### `softWordBreaks` {#settings-softwordbreaks}

<dl>

<dt>Description</dt>
<dd>

Allows enabling or disabling soft word break rules by name.

</dd>

<dt>Type</dt>
<dd>

[`SoftWordBreaks`](#softwordbreaks)

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

#### `spellCheckDelayMs` {#settings-spellcheckdelayms}

<dl>

<dt>Description</dt>
<dd>

Delay in ms after a document has changed before checking it for spelling errors.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `substitutionDefinitions` {#settings-substitutiondefinitions}

<dl>

<dt>Description</dt>
<dd>

The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`SubstitutionDefinitions`](#substitutiondefinitions)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `substitutions` {#settings-substitutions}

<dl>

<dt>Description</dt>
<dd>

The set of substitutions to apply to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`Substitutions`](#substitutions)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `suggestionNumChanges` {#settings-suggestionnumchanges}

<dl>

<dt>Description</dt>
<dd>

The maximum number of changes allowed on a word to be considered a suggestions.

For example, appending an `s` onto `example` -> `examples` is considered 1 change.

Range: between 1 and 5.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `suggestionsTimeout` {#settings-suggestionstimeout}

<dl>

<dt>Description</dt>
<dd>

The maximum amount of time in milliseconds to generate suggestions for a word.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `suggestWords` {#settings-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `unknownWords` {#settings-unknownwords}

<dl>

<dt>Description</dt>
<dd>

Controls how unknown words are handled.

- `report-all` - Report all unknown words (default behavior)
- `report-simple` - Report unknown words that have simple spelling errors, typos, and flagged words.
- `report-common-typos` - Report unknown words that are common typos and flagged words.
- `report-flagged` - Report unknown words that are flagged.

</dd>

<dt>Type</dt>
<dd>

[`UnknownWordsChoices`](#unknownwordschoices)

</dd>

<dt>Since</dt>
<dd>

9.1.0

</dd>

</dl>

---

#### `useGitignore` {#settings-usegitignore}

<dl>

<dt>Description</dt>
<dd>

Tells the spell checker to load `.gitignore` files and skip files that match the globs in the `.gitignore` files found.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `useIntlWordSegmentation` {#settings-useintlwordsegmentation}

<dl>

<dt>Description</dt>
<dd>

Enables locale-sensitive text segmentation to support languages like Japanese, Chinese, Thai, Lao, Khmer, Myanmar, etc.
The locale used for the segmentation is based on the  [language](#settings-language)  setting.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

<dt>Since</dt>
<dd>

10.2.0

</dd>

</dl>

---

#### `usePnP` {#settings-usepnp}

<dl>

<dt>Description</dt>
<dd>

Packages managers like Yarn 2 use a `.pnp.cjs` file to assist in loading
packages stored in the repository.

When true, the spell checker will search up the directory structure for the existence
of a PnP file and load it.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `userWords` {#settings-userwords}

<dl>

<dt>Description</dt>
<dd>

Words to add to global dictionary -- should only be in the user config file.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `validateDirectives` {#settings-validatedirectives}

<dl>

<dt>Description</dt>
<dd>

Verify that the in-document directives are correct.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `version` {#settings-version}

<dl>

<dt>Description</dt>
<dd>

Configuration format version of the settings file.

This controls how the settings in the configuration file behave.

</dd>

<dt>Type</dt>
<dd>

[`Version`](#version)

</dd>

</dl>

---

#### `vfs` {#settings-vfs}

<dl>

<dt>Description</dt>
<dd>

Files to add to the CSpell Virtual File System.

They can be referenced using `cspell-vfs:///<module>/<path-to-file>/<file-name>` URLs.

They can be referenced in the `path` field of dictionary definitions.

</dd>

<dt>Type</dt>
<dd>

[`CSpellVFS`](#cspellvfs)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `words` {#settings-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

## CSpellVFS

| Field | Type | Description |
| ----- | ---- | ----------- |

### CSpellVFS Fields

---

## CSpellVFSData {#cspellvfsdata}

<dl>

<dt>Description</dt>
<dd>

The data content of a CSpellVFS file.

</dd>

<dt>Type</dt>
<dd>

[`CSpellVFSTextData`](#cspellvfstextdata)

</dd>

</dl>

## CSpellVFSFileEntry

| Field                                             | Type                                    | Description                                                                                             |
| ------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [data](#cspellvfsfileentry-data) <sup>_req_</sup> | [`CSpellVFSData`](#cspellvfsdata)       | The content data of the file.                                                                           |
| [encoding](#cspellvfsfileentry-encoding)          | `"base64"` \| `"plaintext"` \| `"utf8"` | The encoding of the data. In most cases the encoding is determined from the data type and filename url. |
| [url](#cspellvfsfileentry-url)                    | [`CSpellVFSFileUrl`](#cspellvfsfileurl) | The optional file vfs url. It is already part of the CSpellVFS key.                                     |

### CSpellVFSFileEntry Fields

---

#### `data` {#cspellvfsfileentry-data}

<dl>

<dt>Description</dt>
<dd>

The content data of the file.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`CSpellVFSData`](#cspellvfsdata)

</dd>

</dl>

---

#### `encoding` {#cspellvfsfileentry-encoding}

<dl>

<dt>Description</dt>
<dd>

The encoding of the data. In most cases the encoding is determined from the data type and filename url.

</dd>

<dt>Type</dt>
<dd>

`"base64"` | `"plaintext"` | `"utf8"`

</dd>

</dl>

---

#### `url` {#cspellvfsfileentry-url}

<dl>

<dt>Description</dt>
<dd>

The optional file vfs url. It is already part of the CSpellVFS key.

</dd>

<dt>Type</dt>
<dd>

[`CSpellVFSFileUrl`](#cspellvfsfileurl)

</dd>

</dl>

---

## CSpellVFSFileUrl {#cspellvfsfileurl}

<dl>

<dt>Description</dt>
<dd>

A URL string representing a CSpellVFS file.
It should be of the form:

```txt
cspell-vfs:///<module>/<path-to-file>/<file-name>
```

Example: `cspell-vfs:///@cspell/dict-en_us/en_US.trie.gz`

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

## CSpellVFSTextData {#cspellvfstextdata}

<dl>

<dt>Description</dt>
<dd>

Data content stored in a string for CSpellVFS file.
It is often encoded (e.g. base64) binary data.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## CacheFormat {#cacheformat}

<dl>

<dt>Type</dt>
<dd>

`"legacy"` | `"universal"`

</dd>

</dl>

## CacheSettings

| Field                                         | Type                                    | Description                                                                        |
| --------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------- |
| [cacheFormat](#cachesettings-cacheformat)     | [`CacheFormat`](#cacheformat)           | Format of the cache file.                                                          |
| [cacheLocation](#cachesettings-cachelocation) | [`FSPathResolvable`](#fspathresolvable) | Path to the cache location. Can be a file or a directory.                          |
| [cacheStrategy](#cachesettings-cachestrategy) | [`CacheStrategy`](#cachestrategy)       | Strategy to use for detecting changed files, default: content                      |
| [useCache](#cachesettings-usecache)           | `boolean`                               | Store the results of processed files in order to only operate on the changed ones. |

### CacheSettings Fields

---

#### `cacheFormat` {#cachesettings-cacheformat}

<dl>

<dt>Description</dt>
<dd>

Format of the cache file.

- `legacy` - use absolute paths in the cache file
- `universal` - use a sharable format.

</dd>

<dt>Type</dt>
<dd>

[`CacheFormat`](#cacheformat)

</dd>

</dl>

---

#### `cacheLocation` {#cachesettings-cachelocation}

<dl>

<dt>Description</dt>
<dd>

Path to the cache location. Can be a file or a directory.
If none specified `.cspellcache` will be used.
Relative paths are relative to the config file in which it
is defined.

A prefix of `${cwd}` is replaced with the current working directory.

</dd>

<dt>Type</dt>
<dd>

[`FSPathResolvable`](#fspathresolvable)

</dd>

</dl>

---

#### `cacheStrategy` {#cachesettings-cachestrategy}

<dl>

<dt>Description</dt>
<dd>

Strategy to use for detecting changed files, default: content

</dd>

<dt>Type</dt>
<dd>

[`CacheStrategy`](#cachestrategy)

</dd>

</dl>

---

#### `useCache` {#cachesettings-usecache}

<dl>

<dt>Description</dt>
<dd>

Store the results of processed files in order to only operate on the changed ones.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

## CacheStrategy {#cachestrategy}

<dl>

<dt>Description</dt>
<dd>

The Strategy to use to detect if a file has changed.

- `content` - uses a hash of the file content to check file changes (slower - more accurate).
- `metadata` - uses the file system timestamp and size to detect changes (fastest, may not work in CI).

</dd>

<dt>Type</dt>
<dd>

`"content"` | `"metadata"`

</dd>

</dl>

---

## CharacterSet {#characterset}

<dl>

<dt>Description</dt>
<dd>

This is a set of characters that can include `-` or `|`

- `-` - indicates a range of characters: `a-c` => `abc`
- `|` - is a group separator, indicating that the characters on either side
  are not related.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

## CharacterSetCosts

| Field                                                        | Type                            | Description                                                            |
| ------------------------------------------------------------ | ------------------------------- | ---------------------------------------------------------------------- |
| [characters](#charactersetcosts-characters) <sup>_req_</sup> | [`CharacterSet`](#characterset) | This is a set of characters that can include `-` or `\|`               |
| [cost](#charactersetcosts-cost) <sup>_req_</sup>             | `number`                        | the cost to insert / delete / replace / swap the characters in a group |
| [penalty](#charactersetcosts-penalty)                        | `number`                        | The penalty cost to apply if the accent is used.                       |

### CharacterSetCosts Fields

---

#### `characters` {#charactersetcosts-characters}

<dl>

<dt>Description</dt>
<dd>

This is a set of characters that can include `-` or `|`

- `-` - indicates a range of characters: `a-c` => `abc`
- `|` - is a group separator, indicating that the characters on either side
  are not related.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`CharacterSet`](#characterset)

</dd>

</dl>

---

#### `cost` {#charactersetcosts-cost}

<dl>

<dt>Description</dt>
<dd>

the cost to insert / delete / replace / swap the characters in a group

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`number`

</dd>

</dl>

---

#### `penalty` {#charactersetcosts-penalty}

<dl>

<dt>Description</dt>
<dd>

The penalty cost to apply if the accent is used.
This is used to discourage

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

## CompatibleEngineVersions

| Field                                                              | Type                                          | Description                                 |
| ------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------- |
| [code-spell-checker](#compatibleengineversions-code-spell-checker) | [`SemVersionPredicate`](#semversionpredicate) | The VSCode Spell Checker version predicate. |
| [cspell](#compatibleengineversions-cspell)                         | [`SemVersionPredicate`](#semversionpredicate) | CSpell version predicate.                   |

### CompatibleEngineVersions Fields

---

#### `code-spell-checker` {#compatibleengineversions-code-spell-checker}

<dl>

<dt>Description</dt>
<dd>

The VSCode Spell Checker version predicate.

</dd>

<dt>Type</dt>
<dd>

[`SemVersionPredicate`](#semversionpredicate)

</dd>

<dt>Since</dt>
<dd>

9.6.3

</dd>

</dl>

---

#### `cspell` {#compatibleengineversions-cspell}

<dl>

<dt>Description</dt>
<dd>

CSpell version predicate.

</dd>

<dt>Type</dt>
<dd>

[`SemVersionPredicate`](#semversionpredicate)

</dd>

<dt>Since</dt>
<dd>

9.6.3

</dd>

</dl>

## CostMapDefInsDel

| Field                                               | Type     | Description                                                                                            |
| --------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| [insDel](#costmapdefinsdel-insdel) <sup>_req_</sup> | `number` | The cost to insert/delete one of the substrings in the map. Note: insert/delete costs are symmetrical. |
| [map](#costmapdefinsdel-map) <sup>_req_</sup>       | `string` | The set of substrings to map, these are generally single character strings.                            |
| [description](#costmapdefinsdel-description)        | `string` | A description to describe the purpose of the map.                                                      |
| [penalty](#costmapdefinsdel-penalty)                | `number` | Add a penalty to the final cost.                                                                       |
| [replace](#costmapdefinsdel-replace)                | `number` | The cost to replace of of the substrings in the map with another substring in the map.                 |
| [swap](#costmapdefinsdel-swap)                      | `number` | The cost to swap two adjacent substrings found in the map.                                             |

### CostMapDefInsDel Fields

---

#### `insDel` {#costmapdefinsdel-insdel}

<dl>

<dt>Description</dt>
<dd>

The cost to insert/delete one of the substrings in the map. Note: insert/delete costs are symmetrical.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`number`

</dd>

</dl>

---

#### `map` {#costmapdefinsdel-map}

<dl>

<dt>Description</dt>
<dd>

The set of substrings to map, these are generally single character strings.

Multiple sets can be defined by using a `|` to separate them.

Example: `"eéê|aåá"` contains two different sets.

To add a multi-character substring use `()`.

Example: `"f(ph)(gh)"` results in the following set: `f`, `ph`, `gh`.

- To match the beginning of a word, use `^`: `"(^I)""`.
- To match the end of a word, use `$`: `"(e$)(ing$)"`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`

</dd>

</dl>

---

#### `description` {#costmapdefinsdel-description}

<dl>

<dt>Description</dt>
<dd>

A description to describe the purpose of the map.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `penalty` {#costmapdefinsdel-penalty}

<dl>

<dt>Description</dt>
<dd>

Add a penalty to the final cost.
This is used to discourage certain suggestions.

Example:

```yaml
# Match adding/removing `-` to the end of a word.
map: "$(-$)"
replace: 50
penalty: 100
```

This makes adding a `-` to the end of a word more expensive.

Think of it as taking the toll way for speed but getting the bill later.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `replace` {#costmapdefinsdel-replace}

<dl>

<dt>Description</dt>
<dd>

The cost to replace of of the substrings in the map with another substring in the map.
Example: Map\['a', 'i']
This would be the cost to substitute `a` with `i`: Like `bat` to `bit` or the reverse.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `swap` {#costmapdefinsdel-swap}

<dl>

<dt>Description</dt>
<dd>

The cost to swap two adjacent substrings found in the map.
Example: Map\['e', 'i']
This represents the cost to change `ei` to `ie` or the reverse.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

## CostMapDefReplace

| Field                                                  | Type     | Description                                                                                            |
| ------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------ |
| [map](#costmapdefreplace-map) <sup>_req_</sup>         | `string` | The set of substrings to map, these are generally single character strings.                            |
| [replace](#costmapdefreplace-replace) <sup>_req_</sup> | `number` | The cost to replace of of the substrings in the map with another substring in the map.                 |
| [description](#costmapdefreplace-description)          | `string` | A description to describe the purpose of the map.                                                      |
| [insDel](#costmapdefreplace-insdel)                    | `number` | The cost to insert/delete one of the substrings in the map. Note: insert/delete costs are symmetrical. |
| [penalty](#costmapdefreplace-penalty)                  | `number` | Add a penalty to the final cost.                                                                       |
| [swap](#costmapdefreplace-swap)                        | `number` | The cost to swap two adjacent substrings found in the map.                                             |

### CostMapDefReplace Fields

---

#### `map` {#costmapdefreplace-map}

<dl>

<dt>Description</dt>
<dd>

The set of substrings to map, these are generally single character strings.

Multiple sets can be defined by using a `|` to separate them.

Example: `"eéê|aåá"` contains two different sets.

To add a multi-character substring use `()`.

Example: `"f(ph)(gh)"` results in the following set: `f`, `ph`, `gh`.

- To match the beginning of a word, use `^`: `"(^I)""`.
- To match the end of a word, use `$`: `"(e$)(ing$)"`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`

</dd>

</dl>

---

#### `replace` {#costmapdefreplace-replace}

<dl>

<dt>Description</dt>
<dd>

The cost to replace of of the substrings in the map with another substring in the map.
Example: Map\['a', 'i']
This would be the cost to substitute `a` with `i`: Like `bat` to `bit` or the reverse.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`number`

</dd>

</dl>

---

#### `description` {#costmapdefreplace-description}

<dl>

<dt>Description</dt>
<dd>

A description to describe the purpose of the map.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `insDel` {#costmapdefreplace-insdel}

<dl>

<dt>Description</dt>
<dd>

The cost to insert/delete one of the substrings in the map. Note: insert/delete costs are symmetrical.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `penalty` {#costmapdefreplace-penalty}

<dl>

<dt>Description</dt>
<dd>

Add a penalty to the final cost.
This is used to discourage certain suggestions.

Example:

```yaml
# Match adding/removing `-` to the end of a word.
map: "$(-$)"
replace: 50
penalty: 100
```

This makes adding a `-` to the end of a word more expensive.

Think of it as taking the toll way for speed but getting the bill later.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `swap` {#costmapdefreplace-swap}

<dl>

<dt>Description</dt>
<dd>

The cost to swap two adjacent substrings found in the map.
Example: Map\['e', 'i']
This represents the cost to change `ei` to `ie` or the reverse.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

## CostMapDefSwap

| Field                                         | Type     | Description                                                                                            |
| --------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| [map](#costmapdefswap-map) <sup>_req_</sup>   | `string` | The set of substrings to map, these are generally single character strings.                            |
| [swap](#costmapdefswap-swap) <sup>_req_</sup> | `number` | The cost to swap two adjacent substrings found in the map.                                             |
| [description](#costmapdefswap-description)    | `string` | A description to describe the purpose of the map.                                                      |
| [insDel](#costmapdefswap-insdel)              | `number` | The cost to insert/delete one of the substrings in the map. Note: insert/delete costs are symmetrical. |
| [penalty](#costmapdefswap-penalty)            | `number` | Add a penalty to the final cost.                                                                       |
| [replace](#costmapdefswap-replace)            | `number` | The cost to replace of of the substrings in the map with another substring in the map.                 |

### CostMapDefSwap Fields

---

#### `map` {#costmapdefswap-map}

<dl>

<dt>Description</dt>
<dd>

The set of substrings to map, these are generally single character strings.

Multiple sets can be defined by using a `|` to separate them.

Example: `"eéê|aåá"` contains two different sets.

To add a multi-character substring use `()`.

Example: `"f(ph)(gh)"` results in the following set: `f`, `ph`, `gh`.

- To match the beginning of a word, use `^`: `"(^I)""`.
- To match the end of a word, use `$`: `"(e$)(ing$)"`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`

</dd>

</dl>

---

#### `swap` {#costmapdefswap-swap}

<dl>

<dt>Description</dt>
<dd>

The cost to swap two adjacent substrings found in the map.
Example: Map\['e', 'i']
This represents the cost to change `ei` to `ie` or the reverse.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`number`

</dd>

</dl>

---

#### `description` {#costmapdefswap-description}

<dl>

<dt>Description</dt>
<dd>

A description to describe the purpose of the map.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `insDel` {#costmapdefswap-insdel}

<dl>

<dt>Description</dt>
<dd>

The cost to insert/delete one of the substrings in the map. Note: insert/delete costs are symmetrical.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `penalty` {#costmapdefswap-penalty}

<dl>

<dt>Description</dt>
<dd>

Add a penalty to the final cost.
This is used to discourage certain suggestions.

Example:

```yaml
# Match adding/removing `-` to the end of a word.
map: "$(-$)"
replace: 50
penalty: 100
```

This makes adding a `-` to the end of a word more expensive.

Think of it as taking the toll way for speed but getting the bill later.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `replace` {#costmapdefswap-replace}

<dl>

<dt>Description</dt>
<dd>

The cost to replace of of the substrings in the map with another substring in the map.
Example: Map\['a', 'i']
This would be the cost to substitute `a` with `i`: Like `bat` to `bit` or the reverse.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

## CustomDictionaryPath {#customdictionarypath}

<dl>

<dt>Description</dt>
<dd>

A path or url to a custom dictionary file.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## CustomDictionaryScope {#customdictionaryscope}

<dl>

<dt>Description</dt>
<dd>

Specifies the scope of a dictionary.

</dd>

<dt>Type</dt>
<dd>

`"user"` | `"workspace"` | `"folder"`

</dd>

</dl>

---

## DictionaryDefinition {#dictionarydefinition}

<dl>

<dt>Type</dt>
<dd>

[`DictionaryDefinitionPreferred`](#dictionarydefinitionpreferred)<br/>[`DictionaryDefinitionCustom`](#dictionarydefinitioncustom)<br/>[`DictionaryDefinitionAugmented`](#dictionarydefinitionaugmented)<br/>[`DictionaryDefinitionInline`](#dictionarydefinitioninline)<br/>[`DictionaryDefinitionSimple`](#dictionarydefinitionsimple)<br/>[`DictionaryDefinitionAlternate`](#dictionarydefinitionalternate)

</dd>

</dl>

## DictionaryDefinitionAlternate

| Field                                                                               | Type                                          | Description                                                                          |
| ----------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------ |
| [file](#dictionarydefinitionalternate-file) <sup>_req_</sup>                        | [`DictionaryPath`](#dictionarypath)           | Path to the file, only for legacy dictionary definitions.                            |
| [name](#dictionarydefinitionalternate-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid)               | This is the name of a dictionary.                                                    |
| [description](#dictionarydefinitionalternate-description)                           | `string`                                      | Optional description of the contents / purpose of the dictionary.                    |
| [ignoreForbiddenWords](#dictionarydefinitionalternate-ignoreforbiddenwords)         | `boolean`                                     | Some dictionaries may contain forbidden words to prevent compounding from generating |
| [kind](#dictionarydefinitionalternate-kind)                                         | [`DictionaryKind`](#dictionarykind)           | Used to specify the type of dictionary being referenced.                             |
| [noSuggest](#dictionarydefinitionalternate-nosuggest)                               | `boolean`                                     | Indicate that suggestions should not come from this dictionary.                      |
| [repMap](#dictionarydefinitionalternate-repmap)                                     | [`ReplaceMap`](#replacemap)                   | Replacement pairs.                                                                   |
| [supportNonStrictSearches](#dictionarydefinitionalternate-supportnonstrictsearches) | `boolean`                                     | Strip case and accents to allow for case insensitive searches and                    |
| [type](#dictionarydefinitionalternate-type)                                         | [`DictionaryFileTypes`](#dictionaryfiletypes) | Type of file:                                                                        |
| [useCompounds](#dictionarydefinitionalternate-usecompounds)                         | `boolean`                                     | Use Compounds.                                                                       |

### DictionaryDefinitionAlternate Fields

---

#### `file` {#dictionarydefinitionalternate-file}

<dl>

<dt>Description</dt>
<dd>

Path to the file, only for legacy dictionary definitions.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryPath`](#dictionarypath)

</dd>

</dl>

---

#### `name` {#dictionarydefinitionalternate-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `description` {#dictionarydefinitionalternate-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignoreForbiddenWords` {#dictionarydefinitionalternate-ignoreforbiddenwords}

<dl>

<dt>Description</dt>
<dd>

Some dictionaries may contain forbidden words to prevent compounding from generating
words that are not valid in the language. These are often
words that are used in other languages or might be generated through compounding.
This setting allows flagged words to be ignored when checking the dictionary.
The effect is similar to the word not being in the dictionary.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `kind` {#dictionarydefinitionalternate-kind}

<dl>

<dt>Description</dt>
<dd>

Used to specify the type of dictionary being referenced.
Values:

- `words` - (default) A dictionary containing words.
- `flag-words` - A dictionary containing flag words. Words found in the dictionary will be treated like `flagWords`.
- `ignore-words` - A dictionary containing words to ignore.
  This is the same as setting `noSuggest` to `true`.
- `suggest-words` - A dictionary containing suggested word corrections. Words found in the
  dictionary will be treated like `suggestWords`.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryKind`](#dictionarykind)

</dd>

<dt>Since</dt>
<dd>

10.3.0

</dd>

</dl>

---

#### `noSuggest` {#dictionarydefinitionalternate-nosuggest}

<dl>

<dt>Description</dt>
<dd>

Indicate that suggestions should not come from this dictionary.
Words in this dictionary are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
this dictionary, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `repMap` {#dictionarydefinitionalternate-repmap}

<dl>

<dt>Description</dt>
<dd>

Replacement pairs.

</dd>

<dt>Type</dt>
<dd>

[`ReplaceMap`](#replacemap)

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitionalternate-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `type` {#dictionarydefinitionalternate-type}

<dl>

<dt>Description</dt>
<dd>

Type of file:

- S - single word per line,
- W - each line can contain one or more words separated by space,
- C - each line is treated like code (Camel Case is allowed).

Default is S.

C is the slowest to load due to the need to split each line based upon code splitting rules.

Note: this settings does not apply to inline dictionaries or `.trie` files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryFileTypes`](#dictionaryfiletypes)

</dd>

</dl>

---

#### `useCompounds` {#dictionarydefinitionalternate-usecompounds}

<dl>

<dt>Description</dt>
<dd>

Use Compounds.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

## DictionaryDefinitionAugmented

| Field                                                                               | Type                                              | Description                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [name](#dictionarydefinitionaugmented-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid)                   | This is the name of a dictionary.                                                    |
| [path](#dictionarydefinitionaugmented-path) <sup>_req_</sup>                        | [`DictionaryPath`](#dictionarypath)               | Path or url to the dictionary file.                                                  |
| [btrie](#dictionarydefinitionaugmented-btrie)                                       | [`DictionaryPathToBTrie`](#dictionarypathtobtrie) | An alternative path to a bTrie dictionary file.                                      |
| [description](#dictionarydefinitionaugmented-description)                           | `string`                                          | Optional description of the contents / purpose of the dictionary.                    |
| [dictionaryInformation](#dictionarydefinitionaugmented-dictionaryinformation)       | [`DictionaryInformation`](#dictionaryinformation) |                                                                                      |
| [ignoreForbiddenWords](#dictionarydefinitionaugmented-ignoreforbiddenwords)         | `boolean`                                         | Some dictionaries may contain forbidden words to prevent compounding from generating |
| [kind](#dictionarydefinitionaugmented-kind)                                         | [`DictionaryKind`](#dictionarykind)               | Used to specify the type of dictionary being referenced.                             |
| [noSuggest](#dictionarydefinitionaugmented-nosuggest)                               | `boolean`                                         | Indicate that suggestions should not come from this dictionary.                      |
| [repMap](#dictionarydefinitionaugmented-repmap)                                     | [`ReplaceMap`](#replacemap)                       | Replacement pairs.                                                                   |
| [supportNonStrictSearches](#dictionarydefinitionaugmented-supportnonstrictsearches) | `boolean`                                         | Strip case and accents to allow for case insensitive searches and                    |
| [type](#dictionarydefinitionaugmented-type)                                         | [`DictionaryFileTypes`](#dictionaryfiletypes)     | Type of file:                                                                        |
| [useCompounds](#dictionarydefinitionaugmented-usecompounds)                         | `boolean`                                         | Use Compounds.                                                                       |

### DictionaryDefinitionAugmented Fields

---

#### `name` {#dictionarydefinitionaugmented-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `path` {#dictionarydefinitionaugmented-path}

<dl>

<dt>Description</dt>
<dd>

Path or url to the dictionary file.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryPath`](#dictionarypath)

</dd>

</dl>

---

#### `btrie` {#dictionarydefinitionaugmented-btrie}

<dl>

<dt>Description</dt>
<dd>

An alternative path to a bTrie dictionary file.
It will be used in place of `path` if the version of CSpell being used
supports btrie files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryPathToBTrie`](#dictionarypathtobtrie)

</dd>

<dt>Since</dt>
<dd>

9.6.0

</dd>

</dl>

---

#### `description` {#dictionarydefinitionaugmented-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `dictionaryInformation` {#dictionarydefinitionaugmented-dictionaryinformation}

<dl>

<dt>Type</dt>
<dd>

[`DictionaryInformation`](#dictionaryinformation)

</dd>

</dl>

---

#### `ignoreForbiddenWords` {#dictionarydefinitionaugmented-ignoreforbiddenwords}

<dl>

<dt>Description</dt>
<dd>

Some dictionaries may contain forbidden words to prevent compounding from generating
words that are not valid in the language. These are often
words that are used in other languages or might be generated through compounding.
This setting allows flagged words to be ignored when checking the dictionary.
The effect is similar to the word not being in the dictionary.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `kind` {#dictionarydefinitionaugmented-kind}

<dl>

<dt>Description</dt>
<dd>

Used to specify the type of dictionary being referenced.
Values:

- `words` - (default) A dictionary containing words.
- `flag-words` - A dictionary containing flag words. Words found in the dictionary will be treated like `flagWords`.
- `ignore-words` - A dictionary containing words to ignore.
  This is the same as setting `noSuggest` to `true`.
- `suggest-words` - A dictionary containing suggested word corrections. Words found in the
  dictionary will be treated like `suggestWords`.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryKind`](#dictionarykind)

</dd>

<dt>Since</dt>
<dd>

10.3.0

</dd>

</dl>

---

#### `noSuggest` {#dictionarydefinitionaugmented-nosuggest}

<dl>

<dt>Description</dt>
<dd>

Indicate that suggestions should not come from this dictionary.
Words in this dictionary are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
this dictionary, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `repMap` {#dictionarydefinitionaugmented-repmap}

<dl>

<dt>Description</dt>
<dd>

Replacement pairs.

</dd>

<dt>Type</dt>
<dd>

[`ReplaceMap`](#replacemap)

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitionaugmented-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `type` {#dictionarydefinitionaugmented-type}

<dl>

<dt>Description</dt>
<dd>

Type of file:

- S - single word per line,
- W - each line can contain one or more words separated by space,
- C - each line is treated like code (Camel Case is allowed).

Default is S.

C is the slowest to load due to the need to split each line based upon code splitting rules.

Note: this settings does not apply to inline dictionaries or `.trie` files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryFileTypes`](#dictionaryfiletypes)

</dd>

</dl>

---

#### `useCompounds` {#dictionarydefinitionaugmented-usecompounds}

<dl>

<dt>Description</dt>
<dd>

Use Compounds.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

## DictionaryDefinitionCustom

| Field                                                                            | Type                                                                                                                        | Description                                                                           |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [addWords](#dictionarydefinitioncustom-addwords) <sup>_req_</sup>                | `boolean`                                                                                                                   | When `true`, let's the spell checker know that words can be added to this dictionary. |
| [name](#dictionarydefinitioncustom-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid)                                                                                             | This is the name of a dictionary.                                                     |
| [path](#dictionarydefinitioncustom-path) <sup>_req_</sup>                        | [`CustomDictionaryPath`](#customdictionarypath)                                                                             | A file path or url to a custom dictionary file.                                       |
| [btrie](#dictionarydefinitioncustom-btrie)                                       | [`DictionaryPathToBTrie`](#dictionarypathtobtrie)                                                                           | An alternative path to a bTrie dictionary file.                                       |
| [description](#dictionarydefinitioncustom-description)                           | `string`                                                                                                                    | Optional description of the contents / purpose of the dictionary.                     |
| [ignoreForbiddenWords](#dictionarydefinitioncustom-ignoreforbiddenwords)         | `boolean`                                                                                                                   | Some dictionaries may contain forbidden words to prevent compounding from generating  |
| [kind](#dictionarydefinitioncustom-kind)                                         | [`DictionaryKind`](#dictionarykind)                                                                                         | Used to specify the type of dictionary being referenced.                              |
| [noSuggest](#dictionarydefinitioncustom-nosuggest)                               | `boolean`                                                                                                                   | Indicate that suggestions should not come from this dictionary.                       |
| [repMap](#dictionarydefinitioncustom-repmap)                                     | [`ReplaceMap`](#replacemap)                                                                                                 | Replacement pairs.                                                                    |
| [scope](#dictionarydefinitioncustom-scope)                                       | [`CustomDictionaryScope`](#customdictionaryscope)<br/>[`CustomDictionaryScope`](#customdictionaryscope)&ZeroWidthSpace;`[]` | Defines the scope for when words will be added to the dictionary.                     |
| [supportNonStrictSearches](#dictionarydefinitioncustom-supportnonstrictsearches) | `boolean`                                                                                                                   | Strip case and accents to allow for case insensitive searches and                     |
| [type](#dictionarydefinitioncustom-type)                                         | [`DictionaryFileTypes`](#dictionaryfiletypes)                                                                               | Type of file:                                                                         |
| [useCompounds](#dictionarydefinitioncustom-usecompounds)                         | `boolean`                                                                                                                   | Use Compounds.                                                                        |

### DictionaryDefinitionCustom Fields

---

#### `addWords` {#dictionarydefinitioncustom-addwords}

<dl>

<dt>Description</dt>
<dd>

When `true`, let's the spell checker know that words can be added to this dictionary.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `name` {#dictionarydefinitioncustom-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `path` {#dictionarydefinitioncustom-path}

<dl>

<dt>Description</dt>
<dd>

A file path or url to a custom dictionary file.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`CustomDictionaryPath`](#customdictionarypath)

</dd>

</dl>

---

#### `btrie` {#dictionarydefinitioncustom-btrie}

<dl>

<dt>Description</dt>
<dd>

An alternative path to a bTrie dictionary file.
It will be used in place of `path` if the version of CSpell being used
supports btrie files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryPathToBTrie`](#dictionarypathtobtrie)

</dd>

<dt>Since</dt>
<dd>

9.6.0

</dd>

</dl>

---

#### `description` {#dictionarydefinitioncustom-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignoreForbiddenWords` {#dictionarydefinitioncustom-ignoreforbiddenwords}

<dl>

<dt>Description</dt>
<dd>

Some dictionaries may contain forbidden words to prevent compounding from generating
words that are not valid in the language. These are often
words that are used in other languages or might be generated through compounding.
This setting allows flagged words to be ignored when checking the dictionary.
The effect is similar to the word not being in the dictionary.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `kind` {#dictionarydefinitioncustom-kind}

<dl>

<dt>Description</dt>
<dd>

Used to specify the type of dictionary being referenced.
Values:

- `words` - (default) A dictionary containing words.
- `flag-words` - A dictionary containing flag words. Words found in the dictionary will be treated like `flagWords`.
- `ignore-words` - A dictionary containing words to ignore.
  This is the same as setting `noSuggest` to `true`.
- `suggest-words` - A dictionary containing suggested word corrections. Words found in the
  dictionary will be treated like `suggestWords`.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryKind`](#dictionarykind)

</dd>

<dt>Since</dt>
<dd>

10.3.0

</dd>

</dl>

---

#### `noSuggest` {#dictionarydefinitioncustom-nosuggest}

<dl>

<dt>Description</dt>
<dd>

Indicate that suggestions should not come from this dictionary.
Words in this dictionary are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
this dictionary, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `repMap` {#dictionarydefinitioncustom-repmap}

<dl>

<dt>Description</dt>
<dd>

Replacement pairs.

</dd>

<dt>Type</dt>
<dd>

[`ReplaceMap`](#replacemap)

</dd>

</dl>

---

#### `scope` {#dictionarydefinitioncustom-scope}

<dl>

<dt>Description</dt>
<dd>

Defines the scope for when words will be added to the dictionary.

Scope values: `user`, `workspace`, `folder`.

</dd>

<dt>Type</dt>
<dd>

[`CustomDictionaryScope`](#customdictionaryscope)<br/>[`CustomDictionaryScope`](#customdictionaryscope)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitioncustom-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `type` {#dictionarydefinitioncustom-type}

<dl>

<dt>Description</dt>
<dd>

Type of file:

- S - single word per line,
- W - each line can contain one or more words separated by space,
- C - each line is treated like code (Camel Case is allowed).

Default is S.

C is the slowest to load due to the need to split each line based upon code splitting rules.

Note: this settings does not apply to inline dictionaries or `.trie` files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryFileTypes`](#dictionaryfiletypes)

</dd>

</dl>

---

#### `useCompounds` {#dictionarydefinitioncustom-usecompounds}

<dl>

<dt>Description</dt>
<dd>

Use Compounds.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

## DictionaryDefinitionInline {#dictionarydefinitioninline}

<dl>

<dt>Description</dt>
<dd>

Inline Dictionary Definitions

</dd>

<dt>Type</dt>
<dd>

[`DictionaryDefinitionInlineWords`](#dictionarydefinitioninlinewords)<br/>[`DictionaryDefinitionInlineIgnoreWords`](#dictionarydefinitioninlineignorewords)<br/>[`DictionaryDefinitionInlineFlagWords`](#dictionarydefinitioninlineflagwords)<br/>[`DictionaryDefinitionInlineSuggestWords`](#dictionarydefinitioninlinesuggestwords)

</dd>

<dt>Since</dt>
<dd>

6.23.0

</dd>

</dl>

## DictionaryDefinitionInlineFlagWords

| Field                                                                                     | Type                            | Description                                                                                   |
| ----------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| [flagWords](#dictionarydefinitioninlineflagwords-flagwords) <sup>_req_</sup>              | `string`&ZeroWidthSpace;`[]`    | List of words to always be considered incorrect. Words found in `flagWords` override `words`. |
| [name](#dictionarydefinitioninlineflagwords-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid) | This is the name of a dictionary.                                                             |
| [description](#dictionarydefinitioninlineflagwords-description)                           | `string`                        | Optional description of the contents / purpose of the dictionary.                             |
| [ignoreWords](#dictionarydefinitioninlineflagwords-ignorewords)                           | `string`&ZeroWidthSpace;`[]`    | List of words to be ignored. An ignored word will not show up as an error, even if it is      |
| [suggestWords](#dictionarydefinitioninlineflagwords-suggestwords)                         | `string`&ZeroWidthSpace;`[]`    | A list of suggested replacements for words.                                                   |
| [supportNonStrictSearches](#dictionarydefinitioninlineflagwords-supportnonstrictsearches) | `boolean`                       | Strip case and accents to allow for case insensitive searches and                             |
| [words](#dictionarydefinitioninlineflagwords-words)                                       | `string`&ZeroWidthSpace;`[]`    | List of words to be considered correct.                                                       |

### DictionaryDefinitionInlineFlagWords Fields

---

#### `flagWords` {#dictionarydefinitioninlineflagwords-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `name` {#dictionarydefinitioninlineflagwords-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `description` {#dictionarydefinitioninlineflagwords-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignoreWords` {#dictionarydefinitioninlineflagwords-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `suggestWords` {#dictionarydefinitioninlineflagwords-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitioninlineflagwords-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `words` {#dictionarydefinitioninlineflagwords-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

## DictionaryDefinitionInlineIgnoreWords

| Field                                                                                       | Type                            | Description                                                                                   |
| ------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| [ignoreWords](#dictionarydefinitioninlineignorewords-ignorewords) <sup>_req_</sup>          | `string`&ZeroWidthSpace;`[]`    | List of words to be ignored. An ignored word will not show up as an error, even if it is      |
| [name](#dictionarydefinitioninlineignorewords-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid) | This is the name of a dictionary.                                                             |
| [description](#dictionarydefinitioninlineignorewords-description)                           | `string`                        | Optional description of the contents / purpose of the dictionary.                             |
| [flagWords](#dictionarydefinitioninlineignorewords-flagwords)                               | `string`&ZeroWidthSpace;`[]`    | List of words to always be considered incorrect. Words found in `flagWords` override `words`. |
| [suggestWords](#dictionarydefinitioninlineignorewords-suggestwords)                         | `string`&ZeroWidthSpace;`[]`    | A list of suggested replacements for words.                                                   |
| [supportNonStrictSearches](#dictionarydefinitioninlineignorewords-supportnonstrictsearches) | `boolean`                       | Strip case and accents to allow for case insensitive searches and                             |
| [words](#dictionarydefinitioninlineignorewords-words)                                       | `string`&ZeroWidthSpace;`[]`    | List of words to be considered correct.                                                       |

### DictionaryDefinitionInlineIgnoreWords Fields

---

#### `ignoreWords` {#dictionarydefinitioninlineignorewords-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `name` {#dictionarydefinitioninlineignorewords-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `description` {#dictionarydefinitioninlineignorewords-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `flagWords` {#dictionarydefinitioninlineignorewords-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `suggestWords` {#dictionarydefinitioninlineignorewords-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitioninlineignorewords-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `words` {#dictionarydefinitioninlineignorewords-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

## DictionaryDefinitionInlineSuggestWords

| Field                                                                                        | Type                            | Description                                                                                   |
| -------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| [name](#dictionarydefinitioninlinesuggestwords-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid) | This is the name of a dictionary.                                                             |
| [suggestWords](#dictionarydefinitioninlinesuggestwords-suggestwords) <sup>_req_</sup>        | `string`&ZeroWidthSpace;`[]`    | A list of suggested replacements for words.                                                   |
| [description](#dictionarydefinitioninlinesuggestwords-description)                           | `string`                        | Optional description of the contents / purpose of the dictionary.                             |
| [flagWords](#dictionarydefinitioninlinesuggestwords-flagwords)                               | `string`&ZeroWidthSpace;`[]`    | List of words to always be considered incorrect. Words found in `flagWords` override `words`. |
| [ignoreWords](#dictionarydefinitioninlinesuggestwords-ignorewords)                           | `string`&ZeroWidthSpace;`[]`    | List of words to be ignored. An ignored word will not show up as an error, even if it is      |
| [supportNonStrictSearches](#dictionarydefinitioninlinesuggestwords-supportnonstrictsearches) | `boolean`                       | Strip case and accents to allow for case insensitive searches and                             |
| [words](#dictionarydefinitioninlinesuggestwords-words)                                       | `string`&ZeroWidthSpace;`[]`    | List of words to be considered correct.                                                       |

### DictionaryDefinitionInlineSuggestWords Fields

---

#### `name` {#dictionarydefinitioninlinesuggestwords-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `suggestWords` {#dictionarydefinitioninlinesuggestwords-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `description` {#dictionarydefinitioninlinesuggestwords-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `flagWords` {#dictionarydefinitioninlinesuggestwords-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `ignoreWords` {#dictionarydefinitioninlinesuggestwords-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitioninlinesuggestwords-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `words` {#dictionarydefinitioninlinesuggestwords-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

## DictionaryDefinitionInlineWords

| Field                                                                                 | Type                            | Description                                                                                   |
| ------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| [name](#dictionarydefinitioninlinewords-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid) | This is the name of a dictionary.                                                             |
| [words](#dictionarydefinitioninlinewords-words) <sup>_req_</sup>                      | `string`&ZeroWidthSpace;`[]`    | List of words to be considered correct.                                                       |
| [description](#dictionarydefinitioninlinewords-description)                           | `string`                        | Optional description of the contents / purpose of the dictionary.                             |
| [flagWords](#dictionarydefinitioninlinewords-flagwords)                               | `string`&ZeroWidthSpace;`[]`    | List of words to always be considered incorrect. Words found in `flagWords` override `words`. |
| [ignoreWords](#dictionarydefinitioninlinewords-ignorewords)                           | `string`&ZeroWidthSpace;`[]`    | List of words to be ignored. An ignored word will not show up as an error, even if it is      |
| [suggestWords](#dictionarydefinitioninlinewords-suggestwords)                         | `string`&ZeroWidthSpace;`[]`    | A list of suggested replacements for words.                                                   |
| [supportNonStrictSearches](#dictionarydefinitioninlinewords-supportnonstrictsearches) | `boolean`                       | Strip case and accents to allow for case insensitive searches and                             |

### DictionaryDefinitionInlineWords Fields

---

#### `name` {#dictionarydefinitioninlinewords-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `words` {#dictionarydefinitioninlinewords-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `description` {#dictionarydefinitioninlinewords-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `flagWords` {#dictionarydefinitioninlinewords-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `ignoreWords` {#dictionarydefinitioninlinewords-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `suggestWords` {#dictionarydefinitioninlinewords-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitioninlinewords-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

## DictionaryDefinitionPreferred

| Field                                                                               | Type                                              | Description                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [name](#dictionarydefinitionpreferred-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid)                   | This is the name of a dictionary.                                                    |
| [path](#dictionarydefinitionpreferred-path) <sup>_req_</sup>                        | [`DictionaryPath`](#dictionarypath)               | Path or url to the dictionary file.                                                  |
| [btrie](#dictionarydefinitionpreferred-btrie)                                       | [`DictionaryPathToBTrie`](#dictionarypathtobtrie) | An alternative path to a bTrie dictionary file.                                      |
| [description](#dictionarydefinitionpreferred-description)                           | `string`                                          | Optional description of the contents / purpose of the dictionary.                    |
| [ignoreForbiddenWords](#dictionarydefinitionpreferred-ignoreforbiddenwords)         | `boolean`                                         | Some dictionaries may contain forbidden words to prevent compounding from generating |
| [kind](#dictionarydefinitionpreferred-kind)                                         | [`DictionaryKind`](#dictionarykind)               | Used to specify the type of dictionary being referenced.                             |
| [noSuggest](#dictionarydefinitionpreferred-nosuggest)                               | `boolean`                                         | Indicate that suggestions should not come from this dictionary.                      |
| [repMap](#dictionarydefinitionpreferred-repmap)                                     | [`ReplaceMap`](#replacemap)                       | Replacement pairs.                                                                   |
| [supportNonStrictSearches](#dictionarydefinitionpreferred-supportnonstrictsearches) | `boolean`                                         | Strip case and accents to allow for case insensitive searches and                    |
| [type](#dictionarydefinitionpreferred-type)                                         | [`DictionaryFileTypes`](#dictionaryfiletypes)     | Type of file:                                                                        |
| [useCompounds](#dictionarydefinitionpreferred-usecompounds)                         | `boolean`                                         | Use Compounds.                                                                       |

### DictionaryDefinitionPreferred Fields

---

#### `name` {#dictionarydefinitionpreferred-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `path` {#dictionarydefinitionpreferred-path}

<dl>

<dt>Description</dt>
<dd>

Path or url to the dictionary file.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryPath`](#dictionarypath)

</dd>

</dl>

---

#### `btrie` {#dictionarydefinitionpreferred-btrie}

<dl>

<dt>Description</dt>
<dd>

An alternative path to a bTrie dictionary file.
It will be used in place of `path` if the version of CSpell being used
supports btrie files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryPathToBTrie`](#dictionarypathtobtrie)

</dd>

<dt>Since</dt>
<dd>

9.6.0

</dd>

</dl>

---

#### `description` {#dictionarydefinitionpreferred-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignoreForbiddenWords` {#dictionarydefinitionpreferred-ignoreforbiddenwords}

<dl>

<dt>Description</dt>
<dd>

Some dictionaries may contain forbidden words to prevent compounding from generating
words that are not valid in the language. These are often
words that are used in other languages or might be generated through compounding.
This setting allows flagged words to be ignored when checking the dictionary.
The effect is similar to the word not being in the dictionary.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `kind` {#dictionarydefinitionpreferred-kind}

<dl>

<dt>Description</dt>
<dd>

Used to specify the type of dictionary being referenced.
Values:

- `words` - (default) A dictionary containing words.
- `flag-words` - A dictionary containing flag words. Words found in the dictionary will be treated like `flagWords`.
- `ignore-words` - A dictionary containing words to ignore.
  This is the same as setting `noSuggest` to `true`.
- `suggest-words` - A dictionary containing suggested word corrections. Words found in the
  dictionary will be treated like `suggestWords`.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryKind`](#dictionarykind)

</dd>

<dt>Since</dt>
<dd>

10.3.0

</dd>

</dl>

---

#### `noSuggest` {#dictionarydefinitionpreferred-nosuggest}

<dl>

<dt>Description</dt>
<dd>

Indicate that suggestions should not come from this dictionary.
Words in this dictionary are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
this dictionary, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `repMap` {#dictionarydefinitionpreferred-repmap}

<dl>

<dt>Description</dt>
<dd>

Replacement pairs.

</dd>

<dt>Type</dt>
<dd>

[`ReplaceMap`](#replacemap)

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitionpreferred-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `type` {#dictionarydefinitionpreferred-type}

<dl>

<dt>Description</dt>
<dd>

Type of file:

- S - single word per line,
- W - each line can contain one or more words separated by space,
- C - each line is treated like code (Camel Case is allowed).

Default is S.

C is the slowest to load due to the need to split each line based upon code splitting rules.

Note: this settings does not apply to inline dictionaries or `.trie` files.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryFileTypes`](#dictionaryfiletypes)

</dd>

</dl>

---

#### `useCompounds` {#dictionarydefinitionpreferred-usecompounds}

<dl>

<dt>Description</dt>
<dd>

Use Compounds.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

## DictionaryDefinitionSimple

| Field                                                                            | Type                            | Description                                                       |
| -------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------- |
| [name](#dictionarydefinitionsimple-name) <sup>_req_</sup>                        | [`DictionaryId`](#dictionaryid) | This is the name of a dictionary.                                 |
| [description](#dictionarydefinitionsimple-description)                           | `string`                        | Optional description of the contents / purpose of the dictionary. |
| [supportNonStrictSearches](#dictionarydefinitionsimple-supportnonstrictsearches) | `boolean`                       | Strip case and accents to allow for case insensitive searches and |

### DictionaryDefinitionSimple Fields

---

#### `name` {#dictionarydefinitionsimple-name}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

#### `description` {#dictionarydefinitionsimple-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of the contents / purpose of the dictionary.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `supportNonStrictSearches` {#dictionarydefinitionsimple-supportnonstrictsearches}

<dl>

<dt>Description</dt>
<dd>

Strip case and accents to allow for case insensitive searches and
words without accents.

Note: this setting only applies to word lists. It has no-impact on trie
dictionaries.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

## DictionaryFileTypes {#dictionaryfiletypes}

<dl>

<dt>Type</dt>
<dd>

`"S"` | `"W"` | `"C"` | `"T"`

</dd>

</dl>

---

## DictionaryId {#dictionaryid}

<dl>

<dt>Description</dt>
<dd>

This is the name of a dictionary.

Name Format:

- Must contain at least 1 number or letter.
- Spaces are allowed.
- Leading and trailing space will be removed.
- Names ARE case-sensitive.
- Must not contain `*`, `!`, `;`, `,`, `{`, `}`, `[`, `]`, `~`.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

## DictionaryInformation

| Field                                                             | Type                                                                                              | Description                                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [accents](#dictionaryinformation-accents)                         | [`CharacterSet`](#characterset)<br/>[`CharacterSetCosts`](#charactersetcosts)&ZeroWidthSpace;`[]` | The accent characters.                                                          |
| [adjustments](#dictionaryinformation-adjustments)                 | [`PatternAdjustment`](#patternadjustment)&ZeroWidthSpace;`[]`                                     | A collection of patterns to test against the suggested words.                   |
| [alphabet](#dictionaryinformation-alphabet)                       | [`CharacterSet`](#characterset)<br/>[`CharacterSetCosts`](#charactersetcosts)&ZeroWidthSpace;`[]` | The alphabet to use.                                                            |
| [costs](#dictionaryinformation-costs)                             | [`EditCosts`](#editcosts)                                                                         | Define edit costs.                                                              |
| [hunspellInformation](#dictionaryinformation-hunspellinformation) | [`HunspellInformation`](#hunspellinformation)                                                     | Used by dictionary authors                                                      |
| [ignore](#dictionaryinformation-ignore)                           | [`CharacterSet`](#characterset)                                                                   | An optional set of characters that can possibly be removed from a word before   |
| [locale](#dictionaryinformation-locale)                           | `string`                                                                                          | The locale of the dictionary.                                                   |
| [suggestionEditCosts](#dictionaryinformation-suggestioneditcosts) | [`SuggestionCostsDefs`](#suggestioncostsdefs)                                                     | Used in making suggestions. The lower the value, the more likely the suggestion |

### DictionaryInformation Fields

---

#### `accents` {#dictionaryinformation-accents}

<dl>

<dt>Description</dt>
<dd>

The accent characters.

Default: `"\u0300-\u0341"`

</dd>

<dt>Type</dt>
<dd>

[`CharacterSet`](#characterset)<br/>[`CharacterSetCosts`](#charactersetcosts)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `adjustments` {#dictionaryinformation-adjustments}

<dl>

<dt>Description</dt>
<dd>

A collection of patterns to test against the suggested words.
If the word matches the pattern, then the penalty is applied.

</dd>

<dt>Type</dt>
<dd>

[`PatternAdjustment`](#patternadjustment)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `alphabet` {#dictionaryinformation-alphabet}

<dl>

<dt>Description</dt>
<dd>

The alphabet to use.

</dd>

<dt>Type</dt>
<dd>

[`CharacterSet`](#characterset)<br/>[`CharacterSetCosts`](#charactersetcosts)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `costs` {#dictionaryinformation-costs}

<dl>

<dt>Description</dt>
<dd>

Define edit costs.

</dd>

<dt>Type</dt>
<dd>

[`EditCosts`](#editcosts)

</dd>

</dl>

---

#### `hunspellInformation` {#dictionaryinformation-hunspellinformation}

<dl>

<dt>Description</dt>
<dd>

Used by dictionary authors

</dd>

<dt>Type</dt>
<dd>

[`HunspellInformation`](#hunspellinformation)

</dd>

</dl>

---

#### `ignore` {#dictionaryinformation-ignore}

<dl>

<dt>Description</dt>
<dd>

An optional set of characters that can possibly be removed from a word before
checking it.

This is useful in languages like Arabic where Harakat accents are optional.

Note: All matching characters are removed or none. Partial removal is not supported.

</dd>

<dt>Type</dt>
<dd>

[`CharacterSet`](#characterset)

</dd>

</dl>

---

#### `locale` {#dictionaryinformation-locale}

<dl>

<dt>Description</dt>
<dd>

The locale of the dictionary.

The locale should follow the IETF BCP 47 standard.
If more than one locale is specified, the first valid locale will be used for casing rules.

Avoid mixing different locales in the same dictionary.

Example: `nl` or `nl-BE`

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `suggestionEditCosts` {#dictionaryinformation-suggestioneditcosts}

<dl>

<dt>Description</dt>
<dd>

Used in making suggestions. The lower the value, the more likely the suggestion
will be near the top of the suggestion list.

</dd>

<dt>Type</dt>
<dd>

[`SuggestionCostsDefs`](#suggestioncostsdefs)

</dd>

</dl>

---

## DictionaryKind {#dictionarykind}

<dl>

<dt>Description</dt>
<dd>

The kind of dictionary.

Used to specify the type of dictionary being referenced.

Values:

- `words` - A dictionary containing words.
- `flag-words` - A dictionary containing flag words.
- `ignore-words` - A dictionary containing words to ignore.
- `suggest-words` - A dictionary containing suggested word corrections.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryKindWords`](#dictionarykindwords)<br/>[`DictionaryKindFlagWords`](#dictionarykindflagwords)<br/>[`DictionaryKindIgnoreWords`](#dictionarykindignorewords)<br/>[`DictionaryKindSuggestWords`](#dictionarykindsuggestwords)

</dd>

</dl>

---

## DictionaryKindFlagWords {#dictionarykindflagwords}

<dl>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## DictionaryKindIgnoreWords {#dictionarykindignorewords}

<dl>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## DictionaryKindSuggestWords {#dictionarykindsuggestwords}

<dl>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## DictionaryKindWords {#dictionarykindwords}

<dl>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## DictionaryNegRef {#dictionarynegref}

<dl>

<dt>Description</dt>
<dd>

This a negative reference to a named dictionary.

It is used to exclude or include a dictionary by name.

The reference starts with 1 or more `!`.

- `!<dictionary_name>` - Used to exclude the dictionary matching `<dictionary_name>`.
- `!!<dictionary_name>` - Used to re-include a dictionary matching `<dictionary_name>`.
  Overrides `!<dictionary_name>`.
- `!!!<dictionary_name>` - Used to exclude a dictionary matching `<dictionary_name>`.
  Overrides `!!<dictionary_name>`.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## DictionaryPath {#dictionarypath}

<dl>

<dt>Description</dt>
<dd>

A File System Path to a dictionary file.
Pattern: `^.*\.(?:txt|trie|btrie|dic)(?:\.gz)?$`

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## DictionaryPathToBTrie {#dictionarypathtobtrie}

<dl>

<dt>Description</dt>
<dd>

A File System Path to a dictionary file.
Pattern: `^.*\.(?:btrie)(?:\.gz)?$`

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

<dt>Since</dt>
<dd>

9.6.0

</dd>

</dl>

---

## DictionaryRef {#dictionaryref}

<dl>

<dt>Description</dt>
<dd>

This a reference to a named dictionary.
It is expected to match the name of a dictionary.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryId`](#dictionaryid)

</dd>

</dl>

---

## DictionaryReference {#dictionaryreference}

<dl>

<dt>Description</dt>
<dd>

Reference to a dictionary by name.
One of:

- [DictionaryRef](#dictionaryref)
- [DictionaryNegRef](#dictionarynegref)

</dd>

<dt>Type</dt>
<dd>

[`DictionaryRef`](#dictionaryref)<br/>[`DictionaryNegRef`](#dictionarynegref)

</dd>

</dl>

## EditCosts

| Field                                               | Type     | Description                                                      |
| --------------------------------------------------- | -------- | ---------------------------------------------------------------- |
| [accentCosts](#editcosts-accentcosts)               | `number` | The cost to add / remove an accent                               |
| [baseCost](#editcosts-basecost)                     | `number` | This is the base cost for making an edit.                        |
| [capsCosts](#editcosts-capscosts)                   | `number` | The cost to change capitalization.                               |
| [firstLetterPenalty](#editcosts-firstletterpenalty) | `number` | The extra cost incurred for changing the first letter of a word. |
| [nonAlphabetCosts](#editcosts-nonalphabetcosts)     | `number` | This is the cost for characters not in the alphabet.             |

### EditCosts Fields

---

#### `accentCosts` {#editcosts-accentcosts}

<dl>

<dt>Description</dt>
<dd>

The cost to add / remove an accent
This should be very cheap, it helps with fixing accent issues.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `baseCost` {#editcosts-basecost}

<dl>

<dt>Description</dt>
<dd>

This is the base cost for making an edit.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `capsCosts` {#editcosts-capscosts}

<dl>

<dt>Description</dt>
<dd>

The cost to change capitalization.
This should be very cheap, it helps with fixing capitalization issues.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `firstLetterPenalty` {#editcosts-firstletterpenalty}

<dl>

<dt>Description</dt>
<dd>

The extra cost incurred for changing the first letter of a word.
This value should be less than `100 - baseCost`.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `nonAlphabetCosts` {#editcosts-nonalphabetcosts}

<dl>

<dt>Description</dt>
<dd>

This is the cost for characters not in the alphabet.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

## FSPathResolvable {#fspathresolvable}

<dl>

<dt>Description</dt>
<dd>

A File System Path.

Special Properties:

- `${cwd}` prefix - will be replaced with the current working directory.
- Relative paths are relative to the configuration file.

</dd>

<dt>Type</dt>
<dd>

[`FsPath`](#fspath)

</dd>

</dl>

---

## FeatureEnableOnly {#featureenableonly}

<dl>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

## Features

| Field                                                                | Type                                      | Description                                                             |
| -------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------- |
| [overrideGlobsMatchFilesOnly](#features-overrideglobsmatchfilesonly) | [`FeatureEnableOnly`](#featureenableonly) | Make the `filename` globs in `overrides` match only the path they name. |
| [weighted-suggestions](#features-weighted-suggestions)               | [`FeatureEnableOnly`](#featureenableonly) | Enable/disable using weighted suggestions.                              |

### Features Fields

---

#### `overrideGlobsMatchFilesOnly` {#features-overrideglobsmatchfilesonly}

<dl>

<dt>Description</dt>
<dd>

Make the `filename` globs in `overrides` match only the path they name.

When disabled, a glob also matches the files inside a folder with that name. For example, `examples.ts`
matches a file named `examples.ts` and every file inside a folder named `examples.ts`. A glob ending in `/**`,
such as `src/**`, also matches a file named `src`.

When enabled:

- A glob such as `examples.ts` or `/src` matches only a file with that name.
- To apply an override to the files in a folder, end the glob with `/`, for example `src/` or `/src/`.

</dd>

<dt>Type</dt>
<dd>

[`FeatureEnableOnly`](#featureenableonly)

</dd>

<dt>Since</dt>
<dd>

10.5.0

</dd>

</dl>

---

#### `weighted-suggestions` {#features-weighted-suggestions}

<dl>

<dt>Description</dt>
<dd>

Enable/disable using weighted suggestions.

</dd>

<dt>Type</dt>
<dd>

[`FeatureEnableOnly`](#featureenableonly)

</dd>

</dl>

---

## FsPath {#fspath}

<dl>

<dt>Description</dt>
<dd>

A File System Path. Relative paths are relative to the configuration file.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## Glob {#glob}

<dl>

<dt>Description</dt>
<dd>

These are glob expressions.

</dd>

<dt>Type</dt>
<dd>

[`SimpleGlob`](#simpleglob)

</dd>

</dl>

## HunspellInformation

| Field                                            | Type     | Description                                         |
| ------------------------------------------------ | -------- | --------------------------------------------------- |
| [aff](#hunspellinformation-aff) <sup>_req_</sup> | `string` | Selected Hunspell AFF content.                      |
| [costs](#hunspellinformation-costs)              | `object` | The costs to apply when using the hunspell settings |

### HunspellInformation Fields

---

#### `aff` {#hunspellinformation-aff}

<dl>

<dt>Description</dt>
<dd>

Selected Hunspell AFF content.
The content must be UTF-8

Sections:

- TRY
- MAP
- REP
- KEY
- ICONV
- OCONV

Example:

```hunspell
# Comment
TRY aeistlunkodmrvpgjhäõbüoöfcwzxðqþ`
MAP aàâäAÀÂÄ
MAP eéèêëEÉÈÊË
MAP iîïyIÎÏY
MAP oôöOÔÖ
MAP (IJ)(Ĳ)
```

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`

</dd>

</dl>

---

#### `costs` {#hunspellinformation-costs}

<dl>

<dt>Description</dt>
<dd>

The costs to apply when using the hunspell settings

</dd>

<dt>Type</dt>
<dd>

`object`

</dd>

</dl>

## IgnorePathPresets

| Field                                                 | Type      | Description                                                                                                      |
| ----------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------- |
| [git](#ignorepathpresets-git)                         | `boolean` | Skip git's own files inside the current directory:                                                               |
| [nestedWorktrees](#ignorepathpresets-nestedworktrees) | `boolean` | Skip git worktrees inside the current directory, such as `.worktrees/feature`. A worktree is another checkout of |

### IgnorePathPresets Fields

---

#### `git` {#ignorepathpresets-git}

<dl>

<dt>Description</dt>
<dd>

Skip git's own files inside the current directory:

- a file named `.git`, which git puts in a worktree or a submodule
- everything inside a `.git` folder, except git's message files

Files outside the current directory are not skipped. For example, a submodule's commit message is in the parent
repository's `.git` folder.

Git's message files stay checked, so a `commit-msg` hook can spell check the commit message. They are the files
whose names end in `MSG`, such as `COMMIT_EDITMSG`, `MERGE_MSG`, and `TAG_EDITMSG`, and `EDIT_DESCRIPTION`.
They are kept in two places:

- directly inside a `.git` folder
- directly inside a linked worktree's folder in `.git/worktrees`

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `nestedWorktrees` {#ignorepathpresets-nestedworktrees}

<dl>

<dt>Description</dt>
<dd>

Skip git worktrees inside the current directory, such as `.worktrees/feature`. A worktree is another checkout of
the same repository, often of another branch.

The worktrees are found in the repository's own records, in `.git/worktrees`, so finding them does not search
the folders. Only the worktrees of the repository that holds the current directory are skipped. Submodules and
other repositories inside the current directory are still checked.

When the current directory is inside a worktree, that worktree's files are still checked.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

## LanguageId {#languageid}

<dl>

<dt>Type</dt>
<dd>

[`LanguageIdSingle`](#languageidsingle)<br/>[`LanguageIdMultiple`](#languageidmultiple)<br/>[`LanguageIdMultipleNeg`](#languageidmultipleneg)

</dd>

</dl>

---

## LanguageIdMultiple {#languageidmultiple}

<dl>

<dt>Description</dt>
<dd>

A single string with a comma separated list of file types:

- `typescript,cpp`
- `json,jsonc,yaml`
- etc.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## LanguageIdMultipleNeg {#languageidmultipleneg}

<dl>

<dt>Description</dt>
<dd>

A Negative File Type used to exclude files of that type.

- `!typescript` - will exclude typescript files.
- `!cpp,!json` - will exclude cpp and json files.
- `!typescript,javascript` - will exclude typescript files and include javascript files.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## LanguageIdSingle {#languageidsingle}

<dl>

<dt>Description</dt>
<dd>

A file type:

- `*` - will match ALL file types.
- `typescript`, `cpp`, `json`, etc.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

## LanguageSetting

| Field                                                                 | Type                                                                      | Description                                                                                                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [languageId](#languagesetting-languageid) <sup>_req_</sup>            | [`MatchingFileType`](#matchingfiletype)                                   | The language id.  Ex: `typescript`, `html`, or `php`.  `*` -- will match all languages.                                                       |
| [allowCompoundWords](#languagesetting-allowcompoundwords)             | `boolean`                                                                 | True to enable compound word checking.                                                                                                        |
| [caseSensitive](#languagesetting-casesensitive)                       | `boolean`                                                                 | Determines if words must match case and accent rules.                                                                                         |
| [description](#languagesetting-description)                           | `string`                                                                  | Optional description of configuration.                                                                                                        |
| [dictionaries](#languagesetting-dictionaries)                         | [`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`         | Optional list of dictionaries to use. Each entry should match the name of the dictionary.                                                     |
| [dictionaryDefinitions](#languagesetting-dictionarydefinitions)       | [`DictionaryDefinition`](#dictionarydefinition)&ZeroWidthSpace;`[]`       | Define additional available dictionaries.                                                                                                     |
| [enabled](#languagesetting-enabled)                                   | `boolean`                                                                 | Is the spell checker enabled.                                                                                                                 |
| [flagWords](#languagesetting-flagwords)                               | `string`&ZeroWidthSpace;`[]`                                              | List of words to always be considered incorrect. Words found in `flagWords` override `words`.                                                 |
| [id](#languagesetting-id)                                             | `string`                                                                  | Optional identifier.                                                                                                                          |
| [ignoreRegExpList](#languagesetting-ignoreregexplist)                 | [`RegExpPatternList`](#regexppatternlist)                                 | List of regular expression patterns or pattern names to exclude from spell checking.                                                          |
| [ignoreWords](#languagesetting-ignorewords)                           | `string`&ZeroWidthSpace;`[]`                                              | List of words to be ignored. An ignored word will not show up as an error, even if it is                                                      |
| [includeRegExpList](#languagesetting-includeregexplist)               | [`RegExpPatternList`](#regexppatternlist)                                 | List of regular expression patterns or defined pattern names to match for spell checking.                                                     |
| [local](#languagesetting-local)                                       | [`LocaleId`](#localeid)<br/>[`LocaleId`](#localeid)&ZeroWidthSpace;`[]`   | Deprecated - The locale filter, matches against the language. This can be a comma separated list. `*` will match all locales.                 |
| [locale](#languagesetting-locale)                                     | [`LocaleId`](#localeid)<br/>[`LocaleId`](#localeid)&ZeroWidthSpace;`[]`   | The locale filter, matches against the language. This can be a comma separated list. `*` will match all locales.                              |
| [name](#languagesetting-name)                                         | `string`                                                                  | Optional name of configuration.                                                                                                               |
| [noSuggestDictionaries](#languagesetting-nosuggestdictionaries)       | [`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`         | Optional list of dictionaries that will not be used for suggestions.                                                                          |
| [patterns](#languagesetting-patterns)                                 | [`RegExpPatternDefinition`](#regexppatterndefinition)&ZeroWidthSpace;`[]` | Defines a list of patterns that can be used with the  [ignoreRegExpList](#languagesetting-ignoreregexplist)  and                              |
| [softWordBreakDefinitions](#languagesetting-softwordbreakdefinitions) | [`SoftWordBreakDefinitions`](#softwordbreakdefinitions)                   | Defines a set of word break rules that can be used for text segmentation.                                                                     |
| [softWordBreaks](#languagesetting-softwordbreaks)                     | [`SoftWordBreaks`](#softwordbreaks)                                       | Allows enabling or disabling soft word break rules by name.                                                                                   |
| [substitutionDefinitions](#languagesetting-substitutiondefinitions)   | [`SubstitutionDefinitions`](#substitutiondefinitions)                     | The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking. |
| [substitutions](#languagesetting-substitutions)                       | [`Substitutions`](#substitutions)                                         | The set of substitutions to apply to a document before spell checking.                                                                        |
| [suggestWords](#languagesetting-suggestwords)                         | `string`&ZeroWidthSpace;`[]`                                              | A list of suggested replacements for words.                                                                                                   |
| [unknownWords](#languagesetting-unknownwords)                         | [`UnknownWordsChoices`](#unknownwordschoices)                             | Controls how unknown words are handled.                                                                                                       |
| [useIntlWordSegmentation](#languagesetting-useintlwordsegmentation)   | `boolean`                                                                 | Enables locale-sensitive text segmentation to support languages like Japanese, Chinese, Thai, Lao, Khmer, Myanmar, etc.                       |
| [words](#languagesetting-words)                                       | `string`&ZeroWidthSpace;`[]`                                              | List of words to be considered correct.                                                                                                       |

### LanguageSetting Fields

---

#### `languageId` {#languagesetting-languageid}

<dl>

<dt>Description</dt>
<dd>

The language id.  Ex: `typescript`, `html`, or `php`.  `*` -- will match all languages.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`MatchingFileType`](#matchingfiletype)

</dd>

</dl>

---

#### `allowCompoundWords` {#languagesetting-allowcompoundwords}

<dl>

<dt>Description</dt>
<dd>

True to enable compound word checking.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `caseSensitive` {#languagesetting-casesensitive}

<dl>

<dt>Description</dt>
<dd>

Determines if words must match case and accent rules.

See [Case Sensitivity](https://cspell.org/docs/case-sensitive/) for more details.

- `false` - Case is ignored and accents can be missing on the entire word.
  Incorrect accents or partially missing accents will be marked as incorrect.
- `true` - Case and accents are enforced.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `description` {#languagesetting-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of configuration.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `dictionaries` {#languagesetting-dictionaries}

<dl>

<dt>Description</dt>
<dd>

Optional list of dictionaries to use. Each entry should match the name of the dictionary.

To remove a dictionary from the list, add `!` before the name.

For example, `!typescript` will turn off the dictionary with the name `typescript`.

See the [Dictionaries](https://cspell.org/docs/dictionaries/)
and [Custom Dictionaries](https://cspell.org/docs/dictionaries/custom-dictionaries/) for more details.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `dictionaryDefinitions` {#languagesetting-dictionarydefinitions}

<dl>

<dt>Description</dt>
<dd>

Define additional available dictionaries.

For example, you can use the following to add a custom dictionary:

```json
"dictionaryDefinitions": [
  { "name": "custom-words", "path": "./custom-words.txt"}
],
"dictionaries": ["custom-words"]
```

</dd>

<dt>Type</dt>
<dd>

[`DictionaryDefinition`](#dictionarydefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `enabled` {#languagesetting-enabled}

<dl>

<dt>Description</dt>
<dd>

Is the spell checker enabled.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `flagWords` {#languagesetting-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `id` {#languagesetting-id}

<dl>

<dt>Description</dt>
<dd>

Optional identifier.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignoreRegExpList` {#languagesetting-ignoreregexplist}

<dl>

<dt>Description</dt>
<dd>

List of regular expression patterns or pattern names to exclude from spell checking.

Example: `["href"]` - to exclude html href pattern.

Regular expressions use JavaScript regular expression syntax.

Example: to ignore ALL-CAPS words

JSON

```json
"ignoreRegExpList": ["/\\b[A-Z]+\\b/g"]
```

YAML

```yaml
ignoreRegExpList:
  - >-
   /\b[A-Z]+\b/g
```

By default, several patterns are excluded. See
[Configuration](https://cspell.org/configuration/patterns) for more details.

While you can create your own patterns, you can also leverage several patterns that are
[built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternList`](#regexppatternlist)

</dd>

</dl>

---

#### `ignoreWords` {#languagesetting-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `includeRegExpList` {#languagesetting-includeregexplist}

<dl>

<dt>Description</dt>
<dd>

List of regular expression patterns or defined pattern names to match for spell checking.

If this property is defined, only text matching the included patterns will be checked.

While you can create your own patterns, you can also leverage several patterns that are
[built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternList`](#regexppatternlist)

</dd>

</dl>

---

#### `local` {#languagesetting-local}

<dl>

<dt>Description</dt>
<dd>

Deprecated - The locale filter, matches against the language. This can be a comma separated list. `*` will match all locales.

</dd>

<dt>Type</dt>
<dd>

[`LocaleId`](#localeid)<br/>[`LocaleId`](#localeid)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `locale` {#languagesetting-locale}

<dl>

<dt>Description</dt>
<dd>

The locale filter, matches against the language. This can be a comma separated list. `*` will match all locales.

</dd>

<dt>Type</dt>
<dd>

[`LocaleId`](#localeid)<br/>[`LocaleId`](#localeid)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `name` {#languagesetting-name}

<dl>

<dt>Description</dt>
<dd>

Optional name of configuration.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `noSuggestDictionaries` {#languagesetting-nosuggestdictionaries}

<dl>

<dt>Description</dt>
<dd>

Optional list of dictionaries that will not be used for suggestions.
Words in these dictionaries are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
one of these dictionaries, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `patterns` {#languagesetting-patterns}

<dl>

<dt>Description</dt>
<dd>

Defines a list of patterns that can be used with the  [ignoreRegExpList](#languagesetting-ignoreregexplist)  and
[includeRegExpList](#languagesetting-includeregexplist)  options.

For example:

```javascript
"ignoreRegExpList": ["comments"],
"patterns": [
  {
    "name": "comment-single-line",
    "pattern": "/#.*/g"
  },
  {
    "name": "comment-multi-line",
    "pattern": "/(?:\\/\\*[\\s\\S]*?\\*\\/)/g"
  },
  // You can also combine multiple named patterns into one single named pattern
  {
    "name": "comments",
    "pattern": ["comment-single-line", "comment-multi-line"]
  }
]
```

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternDefinition`](#regexppatterndefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `softWordBreakDefinitions` {#languagesetting-softwordbreakdefinitions}

<dl>

<dt>Description</dt>
<dd>

Defines a set of word break rules that can be used for text segmentation.

Soft word breaks are done through injecting soft-hyphens at the appropriate positions in the text before spell checking.

This allows for word breaks that might not be captured by the camel case detection.

Note: soft-hyphens are removed before checking the word against the dictionaries.

For example, if there is a soft-hyphen (represented by a `|`) injected between `error` and `code`
`error|code`, the following words would be checked against
the dictionaries: `errorcode`, `error`, and `code`.

</dd>

<dt>Type</dt>
<dd>

[`SoftWordBreakDefinitions`](#softwordbreakdefinitions)

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

#### `softWordBreaks` {#languagesetting-softwordbreaks}

<dl>

<dt>Description</dt>
<dd>

Allows enabling or disabling soft word break rules by name.

</dd>

<dt>Type</dt>
<dd>

[`SoftWordBreaks`](#softwordbreaks)

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

#### `substitutionDefinitions` {#languagesetting-substitutiondefinitions}

<dl>

<dt>Description</dt>
<dd>

The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`SubstitutionDefinitions`](#substitutiondefinitions)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `substitutions` {#languagesetting-substitutions}

<dl>

<dt>Description</dt>
<dd>

The set of substitutions to apply to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`Substitutions`](#substitutions)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `suggestWords` {#languagesetting-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `unknownWords` {#languagesetting-unknownwords}

<dl>

<dt>Description</dt>
<dd>

Controls how unknown words are handled.

- `report-all` - Report all unknown words (default behavior)
- `report-simple` - Report unknown words that have simple spelling errors, typos, and flagged words.
- `report-common-typos` - Report unknown words that are common typos and flagged words.
- `report-flagged` - Report unknown words that are flagged.

</dd>

<dt>Type</dt>
<dd>

[`UnknownWordsChoices`](#unknownwordschoices)

</dd>

<dt>Since</dt>
<dd>

9.1.0

</dd>

</dl>

---

#### `useIntlWordSegmentation` {#languagesetting-useintlwordsegmentation}

<dl>

<dt>Description</dt>
<dd>

Enables locale-sensitive text segmentation to support languages like Japanese, Chinese, Thai, Lao, Khmer, Myanmar, etc.
The locale used for the segmentation is based on the  [language](#settings-language)  setting.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

<dt>Since</dt>
<dd>

10.2.0

</dd>

</dl>

---

#### `words` {#languagesetting-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## LocaleId {#localeid}

<dl>

<dt>Description</dt>
<dd>

This is a written language locale like: `en`, `en-GB`, `fr`, `es`, `de` or `en,fr` for both English and French

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## MatchingFileType {#matchingfiletype}

<dl>

<dt>Type</dt>
<dd>

[`LanguageId`](#languageid)<br/>[`LanguageId`](#languageid)&ZeroWidthSpace;`[]`

</dd>

</dl>

## OverrideSettings

| Field                                                                  | Type                                                                      | Description                                                                                                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [filename](#overridesettings-filename) <sup>_req_</sup>                | [`Glob`](#glob)<br/>[`Glob`](#glob)&ZeroWidthSpace;`[]`                   | Glob pattern or patterns to match against.                                                                                                                           |
| [allowCompoundWords](#overridesettings-allowcompoundwords)             | `boolean`                                                                 | True to enable compound word checking.                                                                                                                               |
| [caseSensitive](#overridesettings-casesensitive)                       | `boolean`                                                                 | Determines if words must match case and accent rules.                                                                                                                |
| [description](#overridesettings-description)                           | `string`                                                                  | Optional description of configuration.                                                                                                                               |
| [dictionaries](#overridesettings-dictionaries)                         | [`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`         | Optional list of dictionaries to use. Each entry should match the name of the dictionary.                                                                            |
| [dictionaryDefinitions](#overridesettings-dictionarydefinitions)       | [`DictionaryDefinition`](#dictionarydefinition)&ZeroWidthSpace;`[]`       | Define additional available dictionaries.                                                                                                                            |
| [enabled](#overridesettings-enabled)                                   | `boolean`                                                                 | Is the spell checker enabled.                                                                                                                                        |
| [enabledFileTypes](#overridesettings-enabledfiletypes)                 | `object`                                                                  | Enable / Disable checking file types (languageIds).                                                                                                                  |
| [enabledLanguageIds](#overridesettings-enabledlanguageids)             | [`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`               | Specify a list of file types to spell check. It is better to use  [Settings.enabledFileTypes](#settings-enabledfiletypes)  to Enable / Disable checking files types. |
| [enableFiletypes](#overridesettings-enablefiletypes)                   | [`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`               | Enable / Disable checking file types (languageIds).                                                                                                                  |
| [flagWords](#overridesettings-flagwords)                               | `string`&ZeroWidthSpace;`[]`                                              | List of words to always be considered incorrect. Words found in `flagWords` override `words`.                                                                        |
| [id](#overridesettings-id)                                             | `string`                                                                  | Optional identifier.                                                                                                                                                 |
| [ignoreRandomStrings](#overridesettings-ignorerandomstrings)           | `boolean`                                                                 | Ignore sequences of characters that look like random strings.                                                                                                        |
| [ignoreRegExpList](#overridesettings-ignoreregexplist)                 | [`RegExpPatternList`](#regexppatternlist)                                 | List of regular expression patterns or pattern names to exclude from spell checking.                                                                                 |
| [ignoreWords](#overridesettings-ignorewords)                           | `string`&ZeroWidthSpace;`[]`                                              | List of words to be ignored. An ignored word will not show up as an error, even if it is                                                                             |
| [includeRegExpList](#overridesettings-includeregexplist)               | [`RegExpPatternList`](#regexppatternlist)                                 | List of regular expression patterns or defined pattern names to match for spell checking.                                                                            |
| [language](#overridesettings-language)                                 | [`LocaleId`](#localeid)                                                   | Sets the locale.                                                                                                                                                     |
| [languageId](#overridesettings-languageid)                             | [`MatchingFileType`](#matchingfiletype)                                   | Sets the programming language id to match file type.                                                                                                                 |
| [languageSettings](#overridesettings-languagesettings)                 | [`LanguageSetting`](#languagesetting)&ZeroWidthSpace;`[]`                 | Additional settings for individual languages.                                                                                                                        |
| [loadDefaultConfiguration](#overridesettings-loaddefaultconfiguration) | `boolean`                                                                 | By default, the bundled dictionary configurations are loaded. Explicitly setting this to `false`                                                                     |
| [maxDuplicateProblems](#overridesettings-maxduplicateproblems)         | `number`                                                                  | The maximum number of times the same word can be flagged as an error in a file.                                                                                      |
| [maxFileSize](#overridesettings-maxfilesize)                           | `number \| string`                                                        | The Maximum size of a file to spell check. This is used to prevent spell checking very large files.                                                                  |
| [maxNumberOfProblems](#overridesettings-maxnumberofproblems)           | `number`                                                                  | The maximum number of problems to report in a file.                                                                                                                  |
| [minRandomLength](#overridesettings-minrandomlength)                   | `number`                                                                  | The minimum length of a random string to be ignored.                                                                                                                 |
| [minWordLength](#overridesettings-minwordlength)                       | `number`                                                                  | The minimum length of a word before checking it against a dictionary.                                                                                                |
| [name](#overridesettings-name)                                         | `string`                                                                  | Optional name of configuration.                                                                                                                                      |
| [noSuggestDictionaries](#overridesettings-nosuggestdictionaries)       | [`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`         | Optional list of dictionaries that will not be used for suggestions.                                                                                                 |
| [numSuggestions](#overridesettings-numsuggestions)                     | `number`                                                                  | Number of suggestions to make.                                                                                                                                       |
| [patterns](#overridesettings-patterns)                                 | [`RegExpPatternDefinition`](#regexppatterndefinition)&ZeroWidthSpace;`[]` | Defines a list of patterns that can be used with the  [ignoreRegExpList](#overridesettings-ignoreregexplist)  and                                                    |
| [pnpFiles](#overridesettings-pnpfiles)                                 | `string`&ZeroWidthSpace;`[]`                                              | The PnP files to search for. Note: `.mjs` files are not currently supported.                                                                                         |
| [softWordBreakDefinitions](#overridesettings-softwordbreakdefinitions) | [`SoftWordBreakDefinitions`](#softwordbreakdefinitions)                   | Defines a set of word break rules that can be used for text segmentation.                                                                                            |
| [softWordBreaks](#overridesettings-softwordbreaks)                     | [`SoftWordBreaks`](#softwordbreaks)                                       | Allows enabling or disabling soft word break rules by name.                                                                                                          |
| [substitutionDefinitions](#overridesettings-substitutiondefinitions)   | [`SubstitutionDefinitions`](#substitutiondefinitions)                     | The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking.                        |
| [substitutions](#overridesettings-substitutions)                       | [`Substitutions`](#substitutions)                                         | The set of substitutions to apply to a document before spell checking.                                                                                               |
| [suggestionNumChanges](#overridesettings-suggestionnumchanges)         | `number`                                                                  | The maximum number of changes allowed on a word to be considered a suggestions.                                                                                      |
| [suggestionsTimeout](#overridesettings-suggestionstimeout)             | `number`                                                                  | The maximum amount of time in milliseconds to generate suggestions for a word.                                                                                       |
| [suggestWords](#overridesettings-suggestwords)                         | `string`&ZeroWidthSpace;`[]`                                              | A list of suggested replacements for words.                                                                                                                          |
| [unknownWords](#overridesettings-unknownwords)                         | [`UnknownWordsChoices`](#unknownwordschoices)                             | Controls how unknown words are handled.                                                                                                                              |
| [useIntlWordSegmentation](#overridesettings-useintlwordsegmentation)   | `boolean`                                                                 | Enables locale-sensitive text segmentation to support languages like Japanese, Chinese, Thai, Lao, Khmer, Myanmar, etc.                                              |
| [usePnP](#overridesettings-usepnp)                                     | `boolean`                                                                 | Packages managers like Yarn 2 use a `.pnp.cjs` file to assist in loading                                                                                             |
| [words](#overridesettings-words)                                       | `string`&ZeroWidthSpace;`[]`                                              | List of words to be considered correct.                                                                                                                              |

### OverrideSettings Fields

---

#### `filename` {#overridesettings-filename}

<dl>

<dt>Description</dt>
<dd>

Glob pattern or patterns to match against.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`Glob`](#glob)<br/>[`Glob`](#glob)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `allowCompoundWords` {#overridesettings-allowcompoundwords}

<dl>

<dt>Description</dt>
<dd>

True to enable compound word checking.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `caseSensitive` {#overridesettings-casesensitive}

<dl>

<dt>Description</dt>
<dd>

Determines if words must match case and accent rules.

See [Case Sensitivity](https://cspell.org/docs/case-sensitive/) for more details.

- `false` - Case is ignored and accents can be missing on the entire word.
  Incorrect accents or partially missing accents will be marked as incorrect.
- `true` - Case and accents are enforced.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `description` {#overridesettings-description}

<dl>

<dt>Description</dt>
<dd>

Optional description of configuration.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `dictionaries` {#overridesettings-dictionaries}

<dl>

<dt>Description</dt>
<dd>

Optional list of dictionaries to use. Each entry should match the name of the dictionary.

To remove a dictionary from the list, add `!` before the name.

For example, `!typescript` will turn off the dictionary with the name `typescript`.

See the [Dictionaries](https://cspell.org/docs/dictionaries/)
and [Custom Dictionaries](https://cspell.org/docs/dictionaries/custom-dictionaries/) for more details.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `dictionaryDefinitions` {#overridesettings-dictionarydefinitions}

<dl>

<dt>Description</dt>
<dd>

Define additional available dictionaries.

For example, you can use the following to add a custom dictionary:

```json
"dictionaryDefinitions": [
  { "name": "custom-words", "path": "./custom-words.txt"}
],
"dictionaries": ["custom-words"]
```

</dd>

<dt>Type</dt>
<dd>

[`DictionaryDefinition`](#dictionarydefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `enabled` {#overridesettings-enabled}

<dl>

<dt>Description</dt>
<dd>

Is the spell checker enabled.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `enabledFileTypes` {#overridesettings-enabledfiletypes}

<dl>

<dt>Description</dt>
<dd>

Enable / Disable checking file types (languageIds).

This setting replaces:  [Settings.enabledLanguageIds](#settings-enabledlanguageids)  and  [Settings.enableFiletypes](#settings-enablefiletypes) .

A Value of:

- `true` - enable checking for the file type
- `false` - disable checking for the file type

A file type of `*` is a wildcard that enables all file types.

**Example: enable all file types**

| File Type | Enabled | Comment                          |
| --------- | ------- | -------------------------------- |
| `*`       | `true`  | Enable all file types.           |
| `json`    | `false` | Disable checking for json files. |

</dd>

<dt>Type</dt>
<dd>

`object`

</dd>

<dt>Since</dt>
<dd>

8.8.1

</dd>

</dl>

---

#### `enabledLanguageIds` {#overridesettings-enabledlanguageids}

<dl>

<dt>Description</dt>
<dd>

Specify a list of file types to spell check. It is better to use  [Settings.enabledFileTypes](#settings-enabledfiletypes)  to Enable / Disable checking files types.

</dd>

<dt>Type</dt>
<dd>

[`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `enableFiletypes` {#overridesettings-enablefiletypes}

<dl>

<dt>Description</dt>
<dd>

Enable / Disable checking file types (languageIds).

These are in addition to the file types specified by  [Settings.enabledLanguageIds](#settings-enabledlanguageids) .
To disable a language, prefix with `!` as in `!json`.

**Example: individual file types**

```
jsonc       // enable checking for jsonc
!json       // disable checking for json
kotlin      // enable checking for kotlin
```

**Example: enable all file types**

```
*           // enable checking for all file types
!json       // except for json
```

</dd>

<dt>Type</dt>
<dd>

[`LanguageIdSingle`](#languageidsingle)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `flagWords` {#overridesettings-flagwords}

<dl>

<dt>Description</dt>
<dd>

List of words to always be considered incorrect. Words found in `flagWords` override `words`.

Format of `flagWords`

- single word entry - `word`
- with suggestions - `word:suggestion` or `word->suggestion, suggestions`

Example:

```ts
"flagWords": [
  "color: colour",
  "incase: in case, encase",
  "canot->cannot",
  "cancelled->canceled"
]
```

Case Sensitivity:

A word is flagged if it exactly matches an entry, or if its lowercased form exactly matches an entry.
In practice this means:

- An entry written in **all lowercase** (e.g. `avocado`) flags that word in any casing found in the
  document — `avocado`, `Avocado`, and `AVOCADO` are all flagged.
- An entry containing **any uppercase letter** (e.g. `Avocado`) only flags that exact casing —
  `avocado` and `AVOCADO` are not flagged.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `id` {#overridesettings-id}

<dl>

<dt>Description</dt>
<dd>

Optional identifier.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `ignoreRandomStrings` {#overridesettings-ignorerandomstrings}

<dl>

<dt>Description</dt>
<dd>

Ignore sequences of characters that look like random strings.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `ignoreRegExpList` {#overridesettings-ignoreregexplist}

<dl>

<dt>Description</dt>
<dd>

List of regular expression patterns or pattern names to exclude from spell checking.

Example: `["href"]` - to exclude html href pattern.

Regular expressions use JavaScript regular expression syntax.

Example: to ignore ALL-CAPS words

JSON

```json
"ignoreRegExpList": ["/\\b[A-Z]+\\b/g"]
```

YAML

```yaml
ignoreRegExpList:
  - >-
   /\b[A-Z]+\b/g
```

By default, several patterns are excluded. See
[Configuration](https://cspell.org/configuration/patterns) for more details.

While you can create your own patterns, you can also leverage several patterns that are
[built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternList`](#regexppatternlist)

</dd>

</dl>

---

#### `ignoreWords` {#overridesettings-ignorewords}

<dl>

<dt>Description</dt>
<dd>

List of words to be ignored. An ignored word will not show up as an error, even if it is
also in the `flagWords`.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `includeRegExpList` {#overridesettings-includeregexplist}

<dl>

<dt>Description</dt>
<dd>

List of regular expression patterns or defined pattern names to match for spell checking.

If this property is defined, only text matching the included patterns will be checked.

While you can create your own patterns, you can also leverage several patterns that are
[built-in to CSpell](https://cspell.org/types/cspell-types/types/PredefinedPatterns.html).

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternList`](#regexppatternlist)

</dd>

</dl>

---

#### `language` {#overridesettings-language}

<dl>

<dt>Description</dt>
<dd>

Sets the locale.

</dd>

<dt>Type</dt>
<dd>

[`LocaleId`](#localeid)

</dd>

</dl>

---

#### `languageId` {#overridesettings-languageid}

<dl>

<dt>Description</dt>
<dd>

Sets the programming language id to match file type.

</dd>

<dt>Type</dt>
<dd>

[`MatchingFileType`](#matchingfiletype)

</dd>

</dl>

---

#### `languageSettings` {#overridesettings-languagesettings}

<dl>

<dt>Description</dt>
<dd>

Additional settings for individual languages.

See [Language Settings](https://cspell.org/configuration/language-settings/) for more details.

</dd>

<dt>Type</dt>
<dd>

[`LanguageSetting`](#languagesetting)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `loadDefaultConfiguration` {#overridesettings-loaddefaultconfiguration}

<dl>

<dt>Description</dt>
<dd>

By default, the bundled dictionary configurations are loaded. Explicitly setting this to `false`
will prevent ALL default configuration from being loaded.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `maxDuplicateProblems` {#overridesettings-maxduplicateproblems}

<dl>

<dt>Description</dt>
<dd>

The maximum number of times the same word can be flagged as an error in a file.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `maxFileSize` {#overridesettings-maxfilesize}

<dl>

<dt>Description</dt>
<dd>

The Maximum size of a file to spell check. This is used to prevent spell checking very large files.

The value can be number or a string formatted `<number>[units]`, number with optional units.

Supported units:

- K, KB - value \* 1024
- M, MB - value \* 2^20
- G, GB - value \* 2^30

Special values:

- `0` - has the effect of removing the limit.

Examples:

- `1000000` - 1 million bytes
- `1000K` or `1000KB` - 1 thousand kilobytes
- `0.5M` or `0.5MB` - 0.5 megabytes

default: no limit

</dd>

<dt>Type</dt>
<dd>

`number | string`

</dd>

<dt>Since</dt>
<dd>

9.4.0

</dd>

</dl>

---

#### `maxNumberOfProblems` {#overridesettings-maxnumberofproblems}

<dl>

<dt>Description</dt>
<dd>

The maximum number of problems to report in a file.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `minRandomLength` {#overridesettings-minrandomlength}

<dl>

<dt>Description</dt>
<dd>

The minimum length of a random string to be ignored.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `minWordLength` {#overridesettings-minwordlength}

<dl>

<dt>Description</dt>
<dd>

The minimum length of a word before checking it against a dictionary.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `name` {#overridesettings-name}

<dl>

<dt>Description</dt>
<dd>

Optional name of configuration.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

#### `noSuggestDictionaries` {#overridesettings-nosuggestdictionaries}

<dl>

<dt>Description</dt>
<dd>

Optional list of dictionaries that will not be used for suggestions.
Words in these dictionaries are considered correct, but will not be
used when making spell correction suggestions.

Note: if a word is suggested by another dictionary, but found in
one of these dictionaries, it will be removed from the set of
possible suggestions.

</dd>

<dt>Type</dt>
<dd>

[`DictionaryReference`](#dictionaryreference)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `numSuggestions` {#overridesettings-numsuggestions}

<dl>

<dt>Description</dt>
<dd>

Number of suggestions to make.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `patterns` {#overridesettings-patterns}

<dl>

<dt>Description</dt>
<dd>

Defines a list of patterns that can be used with the  [ignoreRegExpList](#overridesettings-ignoreregexplist)  and
[includeRegExpList](#overridesettings-includeregexplist)  options.

For example:

```javascript
"ignoreRegExpList": ["comments"],
"patterns": [
  {
    "name": "comment-single-line",
    "pattern": "/#.*/g"
  },
  {
    "name": "comment-multi-line",
    "pattern": "/(?:\\/\\*[\\s\\S]*?\\*\\/)/g"
  },
  // You can also combine multiple named patterns into one single named pattern
  {
    "name": "comments",
    "pattern": ["comment-single-line", "comment-multi-line"]
  }
]
```

</dd>

<dt>Type</dt>
<dd>

[`RegExpPatternDefinition`](#regexppatterndefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `pnpFiles` {#overridesettings-pnpfiles}

<dl>

<dt>Description</dt>
<dd>

The PnP files to search for. Note: `.mjs` files are not currently supported.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `softWordBreakDefinitions` {#overridesettings-softwordbreakdefinitions}

<dl>

<dt>Description</dt>
<dd>

Defines a set of word break rules that can be used for text segmentation.

Soft word breaks are done through injecting soft-hyphens at the appropriate positions in the text before spell checking.

This allows for word breaks that might not be captured by the camel case detection.

Note: soft-hyphens are removed before checking the word against the dictionaries.

For example, if there is a soft-hyphen (represented by a `|`) injected between `error` and `code`
`error|code`, the following words would be checked against
the dictionaries: `errorcode`, `error`, and `code`.

</dd>

<dt>Type</dt>
<dd>

[`SoftWordBreakDefinitions`](#softwordbreakdefinitions)

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

#### `softWordBreaks` {#overridesettings-softwordbreaks}

<dl>

<dt>Description</dt>
<dd>

Allows enabling or disabling soft word break rules by name.

</dd>

<dt>Type</dt>
<dd>

[`SoftWordBreaks`](#softwordbreaks)

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

#### `substitutionDefinitions` {#overridesettings-substitutiondefinitions}

<dl>

<dt>Description</dt>
<dd>

The set of available substitutions. This is a collection of substitution definitions that can be applied to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`SubstitutionDefinitions`](#substitutiondefinitions)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `substitutions` {#overridesettings-substitutions}

<dl>

<dt>Description</dt>
<dd>

The set of substitutions to apply to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`Substitutions`](#substitutions)

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

#### `suggestionNumChanges` {#overridesettings-suggestionnumchanges}

<dl>

<dt>Description</dt>
<dd>

The maximum number of changes allowed on a word to be considered a suggestions.

For example, appending an `s` onto `example` -> `examples` is considered 1 change.

Range: between 1 and 5.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `suggestionsTimeout` {#overridesettings-suggestionstimeout}

<dl>

<dt>Description</dt>
<dd>

The maximum amount of time in milliseconds to generate suggestions for a word.

</dd>

<dt>Type</dt>
<dd>

`number`

</dd>

</dl>

---

#### `suggestWords` {#overridesettings-suggestwords}

<dl>

<dt>Description</dt>
<dd>

A list of suggested replacements for words.
Suggested words provide a way to make preferred suggestions on word replacements.
To hint at a preferred change, but not to require it.

Format of `suggestWords`

- Single suggestion (possible auto fix)
  - `word: suggestion`
  - `word->suggestion`
- Multiple suggestions (not auto fixable)
  - `word: first, second, third`
  - `word->first, second, third`

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `unknownWords` {#overridesettings-unknownwords}

<dl>

<dt>Description</dt>
<dd>

Controls how unknown words are handled.

- `report-all` - Report all unknown words (default behavior)
- `report-simple` - Report unknown words that have simple spelling errors, typos, and flagged words.
- `report-common-typos` - Report unknown words that are common typos and flagged words.
- `report-flagged` - Report unknown words that are flagged.

</dd>

<dt>Type</dt>
<dd>

[`UnknownWordsChoices`](#unknownwordschoices)

</dd>

<dt>Since</dt>
<dd>

9.1.0

</dd>

</dl>

---

#### `useIntlWordSegmentation` {#overridesettings-useintlwordsegmentation}

<dl>

<dt>Description</dt>
<dd>

Enables locale-sensitive text segmentation to support languages like Japanese, Chinese, Thai, Lao, Khmer, Myanmar, etc.
The locale used for the segmentation is based on the  [language](#overridesettings-language)  setting.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

<dt>Since</dt>
<dd>

10.2.0

</dd>

</dl>

---

#### `usePnP` {#overridesettings-usepnp}

<dl>

<dt>Description</dt>
<dd>

Packages managers like Yarn 2 use a `.pnp.cjs` file to assist in loading
packages stored in the repository.

When true, the spell checker will search up the directory structure for the existence
of a PnP file and load it.

</dd>

<dt>Type</dt>
<dd>

`boolean`

</dd>

</dl>

---

#### `words` {#overridesettings-words}

<dl>

<dt>Description</dt>
<dd>

List of words to be considered correct.

</dd>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## Pattern {#pattern}

<dl>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

## PatternAdjustment

| Field                                                  | Type     | Description                                 |
| ------------------------------------------------------ | -------- | ------------------------------------------- |
| [id](#patternadjustment-id) <sup>_req_</sup>           | `string` | Id of the Adjustment, i.e. `short-compound` |
| [penalty](#patternadjustment-penalty) <sup>_req_</sup> | `number` | The amount of penalty to apply.             |
| [regexp](#patternadjustment-regexp) <sup>_req_</sup>   | `string` | RegExp pattern to match                     |

### PatternAdjustment Fields

---

#### `id` {#patternadjustment-id}

<dl>

<dt>Description</dt>
<dd>

Id of the Adjustment, i.e. `short-compound`

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`

</dd>

</dl>

---

#### `penalty` {#patternadjustment-penalty}

<dl>

<dt>Description</dt>
<dd>

The amount of penalty to apply.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`number`

</dd>

</dl>

---

#### `regexp` {#patternadjustment-regexp}

<dl>

<dt>Description</dt>
<dd>

RegExp pattern to match

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

`string`

</dd>

</dl>

---

## PatternId {#patternid}

<dl>

<dt>Description</dt>
<dd>

This matches the name in a pattern definition.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## PatternRef {#patternref}

<dl>

<dt>Description</dt>
<dd>

A PatternRef is a Pattern or PatternId.

</dd>

<dt>Type</dt>
<dd>

[`Pattern`](#pattern)<br/>[`PatternId`](#patternid)<br/>[`PredefinedPatterns`](#predefinedpatterns)

</dd>

</dl>

---

## PredefinedPatterns {#predefinedpatterns}

<dl>

<dt>Type</dt>
<dd>

`"Base64"` | `"Base64MultiLine"` | `"Base64SingleLine"` | `"CStyleComment"` | `"CStyleHexValue"` | `"CSSHexValue"` | `"CommitHash"` | `"CommitHashLink"` | `"Email"` | `"EscapeCharacters"` | `"HexValues"` | `"href"` | `"PhpHereDoc"` | `"PublicKey"` | `"RsaCert"` | `"SshRsa"` | `"SHA"` | `"HashStrings"` | `"SpellCheckerDisable"` | `"SpellCheckerDisableBlock"` | `"SpellCheckerDisableLine"` | `"SpellCheckerDisableNext"` | `"SpellCheckerIgnoreInDocSetting"` | `"string"` | `"UnicodeRef"` | `"Urls"` | `"UUID"` | `"Everything"`

</dd>

</dl>

## RegExpPatternDefinition

| Field                                                        | Type                                                                | Description                                                                    |
| ------------------------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [name](#regexppatterndefinition-name) <sup>_req_</sup>       | [`PatternId`](#patternid)                                           | Pattern name, used as an identifier in ignoreRegExpList and includeRegExpList. |
| [pattern](#regexppatterndefinition-pattern) <sup>_req_</sup> | [`Pattern`](#pattern)<br/>[`Pattern`](#pattern)&ZeroWidthSpace;`[]` | RegExp pattern or array of RegExp patterns.                                    |
| [description](#regexppatterndefinition-description)          | `string`                                                            | Description of the pattern.                                                    |

### RegExpPatternDefinition Fields

---

#### `name` {#regexppatterndefinition-name}

<dl>

<dt>Description</dt>
<dd>

Pattern name, used as an identifier in ignoreRegExpList and includeRegExpList.
It is possible to redefine one of the predefined patterns to override its value.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`PatternId`](#patternid)

</dd>

</dl>

---

#### `pattern` {#regexppatterndefinition-pattern}

<dl>

<dt>Description</dt>
<dd>

RegExp pattern or array of RegExp patterns.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`Pattern`](#pattern)<br/>[`Pattern`](#pattern)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `description` {#regexppatterndefinition-description}

<dl>

<dt>Description</dt>
<dd>

Description of the pattern.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## RegExpPatternList {#regexppatternlist}

<dl>

<dt>Description</dt>
<dd>

A list of pattern names or regular expressions.

</dd>

<dt>Type</dt>
<dd>

[`PatternRef`](#patternref)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## ReplaceEntry {#replaceentry}

<dl>

<dt>Type</dt>
<dd>

`string`&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## ReplaceMap {#replacemap}

<dl>

<dt>Type</dt>
<dd>

[`ReplaceEntry`](#replaceentry)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## ReporterModuleName {#reportermodulename}

<dl>

<dt>Description</dt>
<dd>

The module or path to the the reporter to load.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## ReporterOptions {#reporteroptions}

<dl>

<dt>Description</dt>
<dd>

Options to send to the reporter. These are defined by the reporter.

</dd>

<dt>Type</dt>
<dd>

[`Serializable`](#serializable)

</dd>

</dl>

---

## ReporterSettings {#reportersettings}

<dl>

<dt>Description</dt>
<dd>

Declare a reporter to use.

`default` - is a special name for the default cli reporter.

Examples:

- `"default"` - to use the default reporter
- `"@cspell/cspell-json-reporter"` - use the cspell JSON reporter.
- `["@cspell/cspell-json-reporter", { "outFile": "out.json" }]`

</dd>

<dt>Type</dt>
<dd>

[`ReporterModuleName`](#reportermodulename)<br/>[`ReporterModuleName`](#reportermodulename)&ZeroWidthSpace;`[]`<br/>`[`[`ReporterModuleName`](#reportermodulename), [`ReporterOptions`](#reporteroptions)`]`

</dd>

</dl>

---

## SemVersionPredicate {#semversionpredicate}

<dl>

<dt>Description</dt>
<dd>

Semantic Version Predicate

Examples:

- `>=8`

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## Serializable {#serializable}

<dl>

<dt>Type</dt>
<dd>

`number`<br/>`string`<br/>`boolean`<br/>`null`<br/>`object`

</dd>

</dl>

---

## SimpleGlob {#simpleglob}

<dl>

<dt>Description</dt>
<dd>

Simple Glob string, the root will be globRoot.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## SoftWordBreak {#softwordbreak}

<dl>

<dt>Type</dt>
<dd>

[`SoftWordBreakRegExpString`](#softwordbreakregexpstring)<br/>[`SoftWordBreakPattern`](#softwordbreakpattern)

</dd>

</dl>

## SoftWordBreakDefinitions

| Field | Type | Description |
| ----- | ---- | ----------- |

### SoftWordBreakDefinitions Fields

---

## SoftWordBreakPattern {#softwordbreakpattern}

<dl>

<dt>Description</dt>
<dd>

Defines a word break rule based on a string.

Format:

- `"before|after"` -- Matches a word break between `before` and `after`
- `"before|after$"` -- Matches a word break between `before` and `after` at the end of a word
- `"^before|after"` -- Matches a word break between `before` at the start of a word and `after`
- `"^before|after$"` -- Matches a word break between `before` at the start of a word and `after` at the end of a word
- `"before|"` -- Matches a word break after `before`
- `"^before|"` -- Matches a word break after `before` at the start of a word
- `"|after"` -- Matches a word break before `after`
- `"|after$"` -- Matches a word break before `after` at the end of a word

Where `before` is the text before the word break and `after` is the text after the word break.

Special characters like `|`, `^`, and `$` have specific meanings.

- `|` -- Represents the position of the word break
- `^` -- Indicates the start of a word
- `$` -- Indicates the end of a word

Examples:

- `"^ptr|"` -- Would help with pointer definitions starting with `ptr`, such as `ptrvalue`.
- `"^I|"` -- Would help with interface definitions starting with `I`, such as `IERROR`.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

## SoftWordBreakRegExpString {#softwordbreakregexpstring}

<dl>

<dt>Description</dt>
<dd>

Represents a regular expression used for word break rules.

The matching string will be prefixed and suffixed with a soft-hyphen.
If the matching string is zero length, only a single soft-hyphen will be inserted.
It is best to use lookahead and lookbehind assertions to ensure correct word break positions.

Examples:

- `"/(?<=\\bptr)/"` -- The break would occur after the `ptr`, helping with pointer definitions starting with `ptr`, such as `ptrvalue`.
- `"/(?<=\\bI)(?=[A-Z])/"` -- The break would occur before an uppercase letter following an `I` at a word boundary, helping with interface definitions like `IError`.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

<dt>Since</dt>
<dd>

10.3.1

</dd>

</dl>

---

## SoftWordBreakRule {#softwordbreakrule}

<dl>

<dt>Type</dt>
<dd>

[`SoftWordBreak`](#softwordbreak)<br/>[`SoftWordBreak`](#softwordbreak)&ZeroWidthSpace;`[]`

</dd>

</dl>

## SoftWordBreaks

| Field | Type | Description |
| ----- | ---- | ----------- |

### SoftWordBreaks Fields

## SubstitutionDefinition

| Field                                                       | Type                                                          | Description                                                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [entries](#substitutiondefinition-entries) <sup>_req_</sup> | [`SubstitutionEntry`](#substitutionentry)&ZeroWidthSpace;`[]` | The entries for the substitution definition. This is a collection of substitution entries that can be applied to a         |
| [name](#substitutiondefinition-name) <sup>_req_</sup>       | [`SubstitutionID`](#substitutionid)                           | The name of the substitution definition. This is used to reference the substitution definition in the substitutions array. |
| [description](#substitutiondefinition-description)          | `string`                                                      | An optional description of the substitution definition. This is not used for anything, but can be useful for               |

### SubstitutionDefinition Fields

---

#### `entries` {#substitutiondefinition-entries}

<dl>

<dt>Description</dt>
<dd>

The entries for the substitution definition. This is a collection of substitution entries that can be applied to a
document before spell checking.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`SubstitutionEntry`](#substitutionentry)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

#### `name` {#substitutiondefinition-name}

<dl>

<dt>Description</dt>
<dd>

The name of the substitution definition. This is used to reference the substitution definition in the substitutions array.

</dd>

<dt>Type <sub><sup><em>&lt; required ></em></sup></sub></dt>
<dd>

[`SubstitutionID`](#substitutionid)

</dd>

</dl>

---

#### `description` {#substitutiondefinition-description}

<dl>

<dt>Description</dt>
<dd>

An optional description of the substitution definition. This is not used for anything, but can be useful for
documentation purposes.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## SubstitutionDefinitions {#substitutiondefinitions}

<dl>

<dt>Description</dt>
<dd>

The set of available substitutions. This is a collection of substitution definitions that can be applied to a document
before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`SubstitutionDefinition`](#substitutiondefinition)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## SubstitutionEntry {#substitutionentry}

<dl>

<dt>Description</dt>
<dd>

A substitution entry is a tuple of the form `[find, replacement]`. The find string is the string to find,
and the replacement string is the string to replace it with.

- `find` - The string to find. This is the string that will be replaced in the text. Only an exact match will be replaced.
  The find string is not treated as a regular expression.
- `replacement` - The string to replace the `find` string with. This is the string that will be used to replace the `find`
  string in the text.

</dd>

<dt>Type</dt>
<dd>

`[`&ZeroWidthSpace;`string`, `string`&ZeroWidthSpace;`]`

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

## SubstitutionID {#substitutionid}

<dl>

<dt>Description</dt>
<dd>

The ID for a substitution definition. This is used to reference the substitution definition in the substitutions array.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

<dt>Since</dt>
<dd>

9.7.0

</dd>

</dl>

---

## Substitutions {#substitutions}

<dl>

<dt>Description</dt>
<dd>

The set of substitutions to apply to a document before spell checking.
This is a collection of substitution entries that can be applied to a document before spell checking.

</dd>

<dt>Type</dt>
<dd>

[`SubstitutionEntry`](#substitutionentry)<br/>[`SubstitutionID`](#substitutionid)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## SuggestionCostMapDef {#suggestioncostmapdef}

<dl>

<dt>Description</dt>
<dd>

A WeightedMapDef enables setting weights for edits between related characters and substrings.

Multiple groups can be defined using a `|`.
A multi-character substring is defined using `()`.

For example, in some languages, some letters sound alike.

```yaml
  map: 'sc(sh)(sch)(ss)|t(tt)' # two groups.
  replace: 50    # Make it 1/2 the cost of a normal edit to replace a `t` with `tt`.
```

The following could be used to make inserting, removing, or replacing vowels cheaper.

```yaml
  map: 'aeiouy'
  insDel: 50     # Make it is cheaper to insert or delete a vowel.
  replace: 45    # It is even cheaper to replace one with another.
```

Note: the default edit distance is 100.

</dd>

<dt>Type</dt>
<dd>

[`CostMapDefReplace`](#costmapdefreplace)<br/>[`CostMapDefInsDel`](#costmapdefinsdel)<br/>[`CostMapDefSwap`](#costmapdefswap)

</dd>

</dl>

---

## SuggestionCostsDefs {#suggestioncostsdefs}

<dl>

<dt>Type</dt>
<dd>

[`SuggestionCostMapDef`](#suggestioncostmapdef)&ZeroWidthSpace;`[]`

</dd>

</dl>

---

## UnknownWordsChoices {#unknownwordschoices}

<dl>

<dt>Description</dt>
<dd>

Possible choices for how to handle unknown words.

</dd>

<dt>Type</dt>
<dd>

`"report-all"` | `"report-simple"` | `"report-common-typos"` | `"report-flagged"`

</dd>

</dl>

---

## Version {#version}

<dl>

<dt>Type</dt>
<dd>

[`VersionLatest`](#versionlatest)<br/>[`VersionLegacy`](#versionlegacy)

</dd>

</dl>

---

## VersionLatest {#versionlatest}

<dl>

<dt>Description</dt>
<dd>

Configuration File Version.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>

---

## VersionLegacy {#versionlegacy}

<dl>

<dt>Description</dt>
<dd>

Legacy Configuration File Versions.

</dd>

<dt>Type</dt>
<dd>

`string`

</dd>

</dl>
