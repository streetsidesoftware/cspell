# cspell

A Spell Checker for Code!

`cspell` is a command line tool and library for spell checking code.

## Support Future Development

<!--- @@inject: ../../static/sponsor.md --->

If our tools save you time, please consider supporting their development.

Please show your support through one of the following sites:

<p align="left">
  <a href="https://github.com/sponsors/streetsidesoftware" title="GitHub Sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="https://streetsidesoftware.com/img/sponsor/github-sponsor-dark.png" /><img alt="GitHub Sponsor" src="https://streetsidesoftware.com/img/sponsor/github-sponsor.png" width="180" /></picture></a> &nbsp; <a href="https://thanks.dev/u/gh/streetsidesoftware" title="thanks.dev"><picture><source media="(prefers-color-scheme: dark)" srcset="https://streetsidesoftware.com/img/sponsor/thanks-dev-dark.png" /><img alt="thanks.dev" src="https://streetsidesoftware.com/img/sponsor/thanks-dev.png" width="180" /></picture></a> &nbsp; <a href="https://opencollective.com/cspell" title="Open Collective"><picture><source media="(prefers-color-scheme: dark)" srcset="https://streetsidesoftware.com/img/sponsor/open-collective-dark.png" /><img alt="Open Collective" src="https://streetsidesoftware.com/img/sponsor/open-collective.png" width="180" /></picture></a> &nbsp; <a href="https://streetsidesoftware.com/sponsor/" title="Street Side Software"><picture><source media="(prefers-color-scheme: dark)" srcset="https://streetsidesoftware.com/img/sponsor/cspell-dark.png" /><img alt="CSpell" src="https://streetsidesoftware.com/img/sponsor/cspell.png" width="180" /></picture></a>
</p>

<!--- @@inject-end: ../../static/sponsor.md --->

## Features

- Spell Checks Code -- Parses code into words before checking them against the dictionaries.
  - Supports CamelCase, snake_case, and compoundwords naming styles.
- Self contained -- does not depend upon OS libraries like Hunspell or Aspell. Nor does it depend upon online services.
- Fast -- checks 1000's of lines of code in seconds.
- Programming Language Specific Dictionaries -- Has dedicated support for:
  - JavaScript, TypeScript, Python, PHP, C#, C++, LaTeX, Go, HTML, CSS, etc.
- Customizable -- supports custom dictionaries and word lists.
- Continuous Integration Support -- Can easily be added as a linter to Travis-CI.

cspell was initially built as the spell checking service for the [spell checker extension](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker) for
[Visual Studio Code](https://code.visualstudio.com/).

## Installation

```sh npm2yarn
npm install -g cspell
```

### Docker

There is a docker image at [Packages for cspell](https://github.com/streetsidesoftware/cspell-cli/pkgs/container/cspell).

`cspell` commands below can be run by replacing

```
cspell
```

with:

```
docker run -it -v $PWD:/workdir ghcr.io/streetsidesoftware/cspell:latest
```

**Example:**

```sh
docker run -it -v $PWD:/workdir ghcr.io/streetsidesoftware/cspell:latest lint --help
```

## Basic Usage

Example: recursively spell check all JavaScript files in `src`

**JavaScript files**

```sh
cspell "src/**/*.js"
# or
cspell lint "src/**/*.js"
```

**Check everything**

```sh
cspell "**"
```

**Git: Check Only Changed Files**

```sh
 git diff --name-only | npx cspell --file-list stdin
```

## Command: `lint` -- Spell Checking

The `lint` command is used for spell checking files.

### Help

```sh
cspell lint --help
```

Help, and the tables from `cspell trace` and `cspell dictionaries`, fit the width of your terminal. To use a different
width, set the `COLUMNS` environment variable:

```sh
COLUMNS=60 cspell lint --help
```

### Options

<!--- @@inject: static/help-lint.txt --->

```
Usage: cspell lint [options] [globs...] [file://<path> ...]
                   [stdin[://<path>]]

Patterns:
 - [globs...]            Glob Patterns
 - [stdin]               Read from "stdin" assume text file.
 - [stdin://<path>]      Read stdin; <path> sets file type and config.
 - [file://<path>]       Check the file at <path>

Examples:
    cspell .                        Recursively check all files.
    cspell lint .                   The same as "cspell ."
    cspell "*.js"                   Check .js files in this directory
    cspell "**/*.js"                Check all .js files recursively
    cspell "src/**/*.js"            Only check .js under src
    cspell "**/*.txt" "**/*.js"     Check both .js and .txt files.
    cspell "**/*.{txt,js,md}"       Check .txt, .js, and .md files.
    cat LICENSE | cspell stdin      Check stdin
    cspell stdin://docs/doc.md      Check stdin as "./docs/doc.md"

Check spelling

File Options:
  -r, --root <folder>            The folder that globs and files are
                                 relative to. (default: current
                                 directory)
  -e, --exclude <glob>           Exclude files matching the glob
                                 pattern. This option can be used
                                 multiple times to add multiple globs.
  --gitignore                    Ignore files matching glob patterns
                                 found in .gitignore files.
  --no-gitignore                 Do not use .gitignore files.
  --gitignore-root <path>        Prevent searching for .gitignore files
                                 past <path>.
  --file [file...]               Specify files to spell check. They are
                                 filtered by the [globs...].
  --file-list <path or stdin>    Specify a list of files to be spell
                                 checked. The list is filtered against
                                 the glob file patterns. Note: the
                                 format is 1 file path per line.
  --force-check                  Check the --file and --file-list files
                                 even when they would normally be
                                 excluded.
  --follow-symlinks              Allow checking --file and --file-list
                                 files referenced by symbolic links.
  --max-file-size <size>         Prevent checking files larger than
                                 <size>, e.g. 1MB, 50KB, 1GB.

Glob Options:
  --dot                          Include files and directories starting
                                 with `.` (period) when matching globs.
  --glob-symlinks                Follow symbolic links when matching
                                 globs.

Configuration Options:
  -c, --config <file>            Specify a configuration file to use.
                                 This option can be used multiple times.
  --no-config-search             Disable the search for configuration
                                 near each file.
  --stop-config-search-at <dir>  Prevent searching for configuration
                                 files past <dir>. This option can be
                                 used multiple times.
  --no-default-configuration     Do not load the default configuration
                                 and dictionaries.
  --no-env-substitution          Do not replace environment variables in
                                 configuration files.
  --trust-level <level>          Set how much to trust configuration
                                 files that are code: "full", "low", or
                                 "zero".

Spell Checking Options:
  --locale <locale>              Set language locales, e.g. "en,fr" for
                                 English and French, or "en-GB" for
                                 British English.
  --language-id <file-type>      Force programming language for unknown
                                 extensions, e.g. "php" or "scala".
  --dictionary <name>            Enable a dictionary by name.
  --disable-dictionary <name>    Disable a dictionary by name.
  --report <level>               Set how unknown words are reported.
                                 (choices: "all", "simple", "typos",
                                 "flagged", default: "all")
  --validate-directives          Validate in-document CSpell directives.

Output Options:
  --no-issues                    Do not show the spelling issues.
  --no-progress                  Disable progress messages.
  --no-summary                   Disable the summary message in the
                                 console.
  -s, --silent                   Silent mode, suppress error messages.
  --quiet                        Only show spelling issues or errors.
  --words-only                   Only output the words not found in the
                                 dictionaries.
  -u, --unique                   Only output the first instance of a
                                 word not found in the dictionaries.
  --no-relative                  Issues are displayed with absolute
                                 paths.
  --show-context                 Show the surrounding text around an
                                 issue.
  --show-suggestions             Show spelling suggestions.
  --no-show-suggestions          Do not show spelling suggestions or
                                 fixes.
  --issue-template [template]    Use a custom issue template. See --help
                                 --issue-template for details.
  --color                        Force color.
  --no-color                     Disable color.
  --reporter <module|path>       Specify one or more reporters to use.

Exit Options:
  --no-exit-code                 Do not return an exit code if issues
                                 are found.
  --no-must-find-files           Do not error if no files are found.
  --fail-fast                    Exit after first file with an issue or
                                 error.
  --continue-on-error            Continue processing files even if there
                                 is a configuration error.

Cache Options:
  --cache                        Use cache to only check changed files.
  --no-cache                     Do not use cache.
  --cache-reset                  Reset the cache file.
  --cache-strategy <strategy>    Strategy to use for detecting changed
                                 files. (choices: "content", "metadata",
                                 default: "content")
  --cache-location <path>        Path to the cache file or directory.
                                 (default: ".cspellcache")

Options:
  -v, --verbose                  Display more information about the
                                 files being checked. Add more than one
                                 -v for increased verbosity.
  -h, --help                     display help for command

Legacy Options:
  --no-legacy-glob-behavior      Make globs in a config file relative to
                                 the config file, not to --root.

More Examples:

    cspell "**/*.js" --reporter @cspell/cspell-json-reporter
        This will spell check all ".js" files recursively and use
        "@cspell/cspell-json-reporter".

    cspell . --reporter default
        This will force the default reporter to be used overriding
        any reporters defined in the configuration.

    cspell . --reporter ./<path>/reporter.cjs
        Use a custom reporter. See API for details.

    cspell "*.md" --exclude CHANGELOG.md --files README.md CHANGELOG.md
        Spell check only "README.md" but NOT "CHANGELOG.md".

    cspell "/*.md" --no-must-find-files --files $FILES
        Only spell check the "/*.md" files in $FILES,
        where $FILES is a shell variable containing the list of files.

    cspell --help --verbose
        Show all options including hidden options.

References:
    https://cspell.org
    https://github.com/streetsidesoftware/cspell
```

<!--- @@inject-end: static/help-lint.txt --->

## Command: `check` - Quick Visual Check

Do a quick visual check of a file. This is a great way to see which text is included in the check.

```sh
cspell check <filename>
```

It will produce something like this:
![image](https://user-images.githubusercontent.com/3740137/35588848-2a8f1bca-0602-11e8-9cda-fddee2742c35.png)

### Tip for use with `less`

To get color in less, use `--color` and `less -r`

```sh
cspell check <filename> --color | less -r
```

## Command: `trace` - See which dictionaries contain a word

Trace shows the list of known dictionaries and a `*` next to the ones that contain the word.

A `!` will appear next to the ones where the word is forbidden.

![image](https://user-images.githubusercontent.com/3740137/129488961-b99dbd2f-7daa-4462-96cd-568e0d4c3c6e.png)

### Help `cspell trace --help`

<!--- @@inject: static/help-trace.txt --->

```
Usage: cspell trace [options] [words...]

Trace words -- Search for words in the configuration and dictionaries.

Options:
  -c, --config <file>         Specify a configuration file to use. This
                              option can be used multiple times.
  --trust-level <level>       Set how much to trust configuration files
                              that are code: "full", "low", or "zero".
  --locale <locale>           Set language locales. i.e. "en,fr" for
                              English and French, or "en-GB" for British
                              English.
  --language-id <language>    Use programming language. i.e. "php" or
                              "scala".
  --allow-compound-words      Turn on allowCompoundWords
  --no-allow-compound-words   Turn off allowCompoundWords
  --ignore-case               Ignore case and accents when searching for
                              words.
  --no-ignore-case            Do not ignore case and accents when
                              searching for words.
  --dictionary <name>         Enable a dictionary by name. Can be used
                              multiple times.
  --no-dictionary <name>      Disable a dictionary by name. Can be used
                              multiple times.
  --dictionary-path <format>  Configure how to display the dictionary
                              path. (choices: "hide", "short", "long",
                              "full", default: Display most of the
                              path.)
  --stdin                     Read words from stdin.
  --all                       Show all dictionaries.
  --only-found                Show only dictionaries that have the
                              words.
  --color                     Force color.
  --no-color                  Turn off color.
  --no-default-configuration  Do not load the default configuration and
                              dictionaries.
  -h, --help                  display help for command
```

<!--- @@inject-end: static/help-trace.txt --->

## CI/CD Support

### Mega-Linter

[Mega-Linter](https://megalinter.io/latest/) aggregates 70 linters ready to use out of the box, including [cspell](https://megalinter.io/latest/descriptors/spell_cspell/)

- Can run as a GitHub Action, on other CI tools and locally
- Provides an updated `.cspell.json` file with new unknown words

**Setup**

Quick setup following installation guide in [Mega-Linter documentation](https://megalinter.io/latest/)

### Git commit-hooks

**Setup**

```
npm install -SD cspell
```

**`.git/hooks/pre-commit`**

```sh
#!/bin/sh

exec git diff --cached --name-only | npx cspell --no-summary --no-progress --no-must-find-files --file-list stdin
```

### Using [pre-commit.com](https://pre-commit.com) Hook

Use: [`cspell-cli`](https://github.com/streetsidesoftware/cspell-cli#setup-pre-commit-hook)

## Compatibility

CSpell runs in any of these:

<!--- @@inject: static/compatibility.md#values-file=versions:compatibility.json --->

- Node.js `>=22.18.0`
- Deno `>=2.3.7`
- Bun `>=1.3.3`

<!--- @@inject-end: static/compatibility.md#values-file=versions:compatibility.json --->

## How it works

The concept is simple: split camelCase and snake_case words before checking them against a list of known words.

- `camelCase` -> `camel case`
- `HTMLInput` -> `html input`
- `srcCode` -> `src code`
- `snake_case_words` -> `snake case words`
- `camel2snake` -> `camel snake` -- (the 2 is ignored)
- `function parseJson(text: string)` -> `function parse json text string`

### Special cases

- Escape sequences like `\n` and `\t` are stripped from words one character at a time: the backslash is
  always removed, and the letter (`n`, `t`, etc.) is kept only if doing so still produces a known word.
  - `\narrow` -> `narrow` -- the `n` is kept because `narrow` is a word.
  - `\ncode` -> `code` -- the `n` is dropped too, because `ncode` is not a word.
  - `\network` -> `network` -- the `n` is kept because `network` is a word, but this might hide a real
    typo if `\n` was actually meant as a newline followed by a misspelling.

### Things to note

- By default, case and accent checking is off for English, so it will not catch errors like `english` which should be `English`.
  This is controlled by the `caseSensitive` setting -- see [Case and Accent Sensitivity](https://cspell.org/docs/case-sensitive).
  Some language dictionaries (like German, French, and Spanish) turn on case sensitivity by default.
- The spellchecker uses dictionaries stored locally. It does not send anything outside your machine.
- The words in the dictionaries can and do contain errors.
- There are missing words.
- Only words longer than 3 characters are checked. "jsj" is ok, while "jsja" is not.
- All symbols and punctuation are ignored.

## In Document Settings

It is possible to add spell check settings into your source code.
This is to help with file-specific issues that may not be applicable to the entire project.

All settings are prefixed with `cspell:`, `spell-checker:`, or `spellchecker:` (the prefix is case insensitive, and the hyphen in `spell-checker:` is optional).

- `disable` -- turn off the spell checker for a section of code.
- `enable` -- turn the spell checker back on after it has been turned off.
- `ignore` -- specify a list of words to be ignored.
- `words` -- specify a list of words to be considered correct and will appear in the suggestions list.
- `ignoreRegExp` -- Any text matching the regular expression will NOT be checked for spelling.
- `includeRegExp` -- Only text matching the collection of includeRegExp will be checked.
- `enableCompoundWords` / `disableCompoundWords` -- Allow / disallow words like: "stringlength".
- `dictionaries` -- specify a list of the names of the dictionaries to use.

### Enable / Disable checking sections of code

It is possible to disable / enable the spell checker by adding comments to your code.

#### Disable Checking

- `/* cspell:disable */`
- `/* spell-checker: disable */`
- `/* spellchecker: disable */`
- `// cspell:disable-line` -- disables checking for the current line.
- `/* cspell:disable-next-line */` -- disables checking till the end of the next line.

<!--- cspell:enable -->

#### Enable Checking

- `/* cspell:enable */`
- `/* spell-checker: enable */`
- `/* spellchecker: enable */`

#### Example

```javascript
// cspell:disable
const wackyWord = ['zaallano', 'wooorrdd', 'zzooommmmmmmm'];
/* cspell:enable */

const words = ['zaallano', 'wooorrdd', 'zzooommmmmmmm']; // cspell:disable-line disables this entire line

// To disable the next line, use cspell:disable-next-line
const moreWords = ['ieeees', 'beees', 'treeees'];

// Nesting disable / enable is not Supported

// spell-checker:disable
// It is now disabled.

var liep = 1;

/* cspell:disable */
// It is still disabled

// cspell:enable
// It is now enabled

const str = 'goededag'; // <- will be flagged as an error.

// spell-checker:enable <- doesn't do anything

// cSPELL:DISABLE <-- also works.

// if there isn't an enable, spelling is disabled till the end of the file.
const str = 'goedemorgen'; // <- will NOT be flagged as an error.
```

<!--- cspell:enable -->

### Ignore

_Ignore_ allows you to specify a list of words you want to ignore within the document.

```javascript
// cspell:ignore zaallano, wooorrdd
// cspell:ignore zzooommmmmmmm
const wackyWord = ['zaallano', 'wooorrdd', 'zzooommmmmmmm'];
```

**Note:** words defined with `ignore` will be ignored for the entire file.

### Words

The _words_ list allows you to add words that will be considered correct and will be used as suggestions.

```javascript
// cspell:words woorxs sweeetbeat
const companyName = 'woorxs sweeetbeat';
```

**Note:** words defined with `words` will be used for the entire file.

### Enable / Disable compound words

In some programming language it is common to glue words together.

```c
// cspell:enableCompoundWords
char * errormessage;  // Is ok with cspell:enableCompoundWords
int    errornumber;   // Is also ok.
```

**Note:** Compound word checking cannot be turned on / off in the same file.
The last setting in the file determines the value for the entire file.

### Excluding and Including Text to be checked.

By default, the entire document is checked for spelling.
`cspell:disable`/`cspell:enable` above allows you to block off sections of the document.
`ignoreRegExp` and `includeRegExp` give you the ability to ignore or include patterns of text.
By default the flags `gim` are added if no flags are specified.

The spell checker works in the following way:

1. Find all text matching `includeRegExp`
1. Remove any text matching `ignoreRegExp`
1. Check the remaining text.

#### Exclude Example

```javascript
// cspell:ignoreRegExp 0x[0-9a-f]+     -- will ignore c style hex numbers
// cspell:ignoreRegExp /0x[0-9A-F]+/g  -- will ignore upper case c style hex numbers.
// cspell:ignoreRegExp g{5} h{5}       -- will only match ggggg, but not hhhhh or 'ggggg hhhhh'
// cspell:ignoreRegExp g{5}|h{5}       -- will match both ggggg and hhhhh
// cspell:ignoreRegExp /g{5} h{5}/     -- will match 'ggggg hhhhh'
/* cspell:ignoreRegExp /n{5}/          -- will NOT work as expected because of the ending comment -> */
/*
   cspell:ignoreRegExp /q{5}/          -- will match qqqqq just fine but NOT QQQQQ
*/
// cspell:ignoreRegExp /[^\s]{40,}/    -- will ignore long strings with no spaces.
// cspell:ignoreRegExp Email           -- this will ignore email like patterns -- see Predefined RegExp expressions
var encodedImage = 'HR+cPzr7XGAOJNurPL0G8I2kU0UhKcqFssoKvFTR7z0T3VJfK37vS025uKroHfJ9nA6WWbHZ/ASn...';
var email1 = 'emailaddress@myfancynewcompany.com';
var email2 = '<emailaddress@myfancynewcompany.com>';
```

**Note:** `ignoreRegExp` and `includeRegExp` apply to the entire file, unlike `cspell:disable`/`cspell:enable`,
which only affect the section of code between them.

#### Include Example

In general you should not need to use `includeRegExp`. But if you are mixing languages then it could come in helpful.

```Python
# cspell:includeRegExp #.*
# cspell:includeRegExp ("""|''')[^\1]*\1
# only comments and block strings will be checked for spelling.
def sum_it(self, seq):
    """This is checked for spelling"""
    variabele = 0
    alinea = 'this is not checked'
    for num in seq:
        # The local state of 'value' will be retained between iterations
        variabele += num
        yield variabele
```

### Dictionaries

The _dictionaries_ list allows you to specify dictionaries to use for the file.

```javascript
// cspell:dictionaries lorem-ipsum
const companyName = 'Lorem ipsum dolor sit amet';
```

**Note:** dictionaries specified with `dictionaries` will be used for the entire file.

## Predefined RegExp expressions

### Exclude patterns

- `Urls`<sup>1</sup> -- Matches urls
- `HexValues` -- Matches common hex format like `#aaa`, `0xfeef`, `\u0134`
- `Base64`<sup>1</sup> -- matches base64 blocks of text longer than 40 characters.
- `Email` -- matches most email addresses.

### Include Patterns

- `Everything`<sup>1</sup> -- By default we match an entire document and remove the excludes.
- `string` -- This matches common string formats like '...', "...", and \`...\`
- `CStyleComment` -- These are C Style comments /\* \*/ and //
- `PhpHereDoc` -- This matches PHPHereDoc strings.

<sup>1.</sup> These patterns are part of the default include/exclude list for every file.

## Customization

_cspell_'s behavior can be controlled through a config file. By default it looks for any of the following files:

- `.cspell.json`
- `cspell.json`
- `.cSpell.json`
- `cSpell.json`
- `cspell.config.js`
- `cspell.config.cjs`
- `cspell.config.mjs`
- `cspell.config.ts`
- `cspell.config.cts`
- `cspell.config.mts`
- `cspell.config.json`
- `cspell.config.yaml`
- `cspell.config.yml`
- `cspell.config.toml`
- `cspell.yaml`
- `cspell.yml`

Or you can specify a path to a config file with the `--config <file>` argument on the command line.

### How Configuration Is Determined

Spell checking is a two step process:

1. **Determine which files to check** -- from command line globs (or the configuration's `files` setting if no
   globs are specified), or from `--file`/`--files`/`--file-list`, filtered against `ignorePaths`, `--exclude`, and
   `.gitignore`.
1. **Determine the settings, and check the document** -- merge the built-in defaults, the configuration loaded
   at start up (the project's configuration file, found searching upward from the current directory, or specified with
   `--config`, plus a few CLI flags like `--dictionary`, `--disable-dictionary`, and `--report`), and the
   configuration file nearest the document, which overrides all of the above. Then apply `overrides` and
   `languageSettings` that match the document, then any in-document directives (`cspell:ignore`, `cspell:words`,
   etc.), which always take precedence.

Most other CLI flags (`--no-progress`, `--show-suggestions`, `-v`/`--verbose`, `--color`, ...) only control what
the CLI reports and are not part of this process.

See [Configuration Resolution & Overrides](https://cspell.org/configuration/overrides/) and
[In-Document Settings](https://cspell.org/configuration/document-settings/) for details.

### `cspell.json`

#### Example `cspell.json` file

```jsonc
// cSpell Settings
{
  // Version of the setting file.  Always 0.2
  "version": "0.2",
  // language - current active spelling language
  "language": "en",
  // words - list of words to be always considered correct
  "words": ["mkdirp", "tsmerge", "githubusercontent", "streetsidesoftware", "vsmarketplacebadge", "visualstudio"],
  // flagWords - list of words to be always considered incorrect
  // This is useful for offensive words and common spelling errors.
  // For example "hte" should be "the"
  "flagWords": ["hte"]
}
```

#### Example `cspell.config.mjs` file

```js
// @ts-check

import { defineConfig } from 'cspell';

export default defineConfig({
  words: ['mycompany']
});
```

### Configuration Sections

- `version` - currently always 0.2 - controls how the settings in the configuration file behave.

- `language` - this specifies the language locale to use in choosing the general dictionary.
  For example: `"language": "en-GB"` tells cspell to use British English instead of US English.

- `words` - a list of words to be considered correct.

- `flagWords` - a list of words to be always considered incorrect

- `ignoreWords` - a list of words to be ignored (even if they are in the flagWords).

- `ignorePaths` - a list of globs to specify which files are to be ignored.

  **Example**

  ```json
  "ignorePaths": ["node_modules/**"]
  ```

  will cause cspell to ignore anything in the `node_modules` directory.

- `maxNumberOfProblems` - defaults to **_10,000_** per file.

- `minWordLength` - defaults to **_4_** - the minimum length of a word before it is checked.

- `allowCompoundWords` - defaults to **_false_**; set to **true** to allow compound words by default.

- `dictionaries` - list of the names of the dictionaries to use. See [Dictionaries](#dictionaries) below.

- `dictionaryDefinitions` - this list defines any custom dictionaries to use. This is how you can include other languages like Spanish.

  **Example**

  ```javascript
  "language": "en",
  // Dictionaries "spanish", "ruby", and "company-terms" will always be checked.
  // Including "spanish" in the list of dictionaries means both Spanish and English
  // words will be considered correct.
  "dictionaries": ["spanish", "ruby", "company-terms", "fonts"],
  // Define each dictionary. Relative paths are relative to the config file.
  "dictionaryDefinitions": [
      { "name": "spanish", "path": "./spanish-words.txt"},
      { "name": "ruby", "path": "./ruby.txt"},
      { "name": "company-terms", "path": "./corp-terms.txt"}
  ],
  ```

- `ignoreRegExpList` - list of patterns to be ignored

- `includeRegExpList` - _(Advanced)_ limits the text checked to be only that matching the expressions in the list.

- `patterns` - this allows you to define named patterns to be used with
  `ignoreRegExpList` and `includeRegExpList`.

- `languageSettings` - this allows for per programming language configuration settings. See [LanguageSettings](#languagesettings)

- `overrides` - this allows for settings to be based upon the file name or path. It is useful for setting the language for localization.

## Dictionaries

The spell checker includes a set of default dictionaries.

### General Dictionaries

- **en_US** - Derived from Hunspell US English words.
- **en-gb** - Derived from Hunspell GB English words.
- **companies** - List of well known companies
- **softwareTerms** - Software Terms and concepts like "coroutine", "debounce", "tree", etc.
- **misc** - Terms that do not belong in the other dictionaries.

### Programming Language Dictionaries

- **typescript** - keywords for TypeScript and JavaScript
- **node** - terms related to using nodejs.
- **php** - _php_ keywords and library methods
- **go** - _go_ keywords and library methods
- **python** - _python_ keywords
- **powershell** - _powershell_ keywords
- **html** - _html_ related keywords
- **css** - _css_, _less_, and _scss_ related keywords
- **cpp** - _C++_ related keywords
- **csharp** - _C#_ related keywords
- **latex** - LaTeX related words
- **bash** - Bash/shell script keywords

### Miscellaneous Dictionaries

- **fonts** - long list of fonts - to assist with _css_
- **filetypes** - list of file types
- **npm** - list of top 500+ package names on npm.

### Dictionary Definition

- **name** - The reference name of the dictionary, used with program language settings
- **description** - Optional description
- **path** - Path to the file, can be relative or absolute. Relative path is relative to the
  current `cspell.json` file.
- **repMap** - Optional replacement map used to replace characters prior to searching the dictionary.
  Example:
  ```javascript
      // Replace various tick marks with a single '
      "repMap": [["'|`|’", "'"]]
  ```
- **useCompounds** - allow compound words

```javascript
// Define each dictionary. Relative paths are relative to the config file.
"dictionaryDefinitions": [
    { "name": "spanish", "path": "./spanish-words.txt"},
    { "name": "ruby", "path": "./ruby.txt"},
    { "name": "company-terms", "path": "./corp-terms.txt"}
],
```

### Disabling a Dictionary

It is possible to prevent a dictionary from being loaded. This is useful if you want to use your own dictionary or just
turn off an existing dictionary.

#### Disable Default cpp Dictionary

```javascript
"dictionaries": ["!cpp"],
"overrides": [
  {
      "filename": "legacy/**/*.cpp",
      "dictionaries": ["!!cpp"], // add it back for *.cpp files under the legacy folder
  },
]
```

The number of `!`s is important.

- `!cpp` remove `cpp` dictionary
- `!!cpp` add it back
- `!!!cpp` remove it again.

## LanguageSettings

The Language Settings allow configuration to be based upon the programming language and/or the locale.
There are two selector fields `locale` and `languageId`.

- `languageId` defines which programming languages to match against.
  A value of `"python,javascript"` will match against _python_ and _javascript_ files. To match against ALL programming languages,
  use `"*"`.
- `locale` defines which spoken languages to match against. A value of `"en-GB,nl"` will match against British English or Dutch.
  A value of `"*"` will match all spoken languages.
- Most configuration values allowed in a `cspell.json` file can be defined or redefined within the `languageSettings`.

```javascript
    "languageSettings": [
        {
            // VSCode languageId. i.e. typescript, java, go, cpp, javascript, markdown, latex
            // * will match against any file type.
            "languageId": "c,cpp",
            // Language locale. i.e. en-US, de-AT, or ru. * will match all locales.
            // Multiple locales can be specified like: "en, en-US" to match both English and English US.
            "locale": "*",
            // To exclude patterns, add them to "ignoreRegExpList"
            "ignoreRegExpList": [
                "/#include.*/"
            ],
            // List of dictionaries to enable by name in `dictionaryDefinitions`
            "dictionaries": ["cpp"],
            // Dictionary definitions can also be supplied here. They are only used iff "languageId" and "locale" match.
            "dictionaryDefinitions": []
        }
    ]
```

## Overrides

Overrides are useful for forcing configuration on a per file basis.

Example:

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

<!--- @@inject: ../../static/footer.md --->

<br/>

---

<p align="center">Brought to you by <a href="https://streetsidesoftware.com" title="Street Side Software"><img width="16" alt="Street Side Software Logo" src="https://i.imgur.com/CyduuVY.png" /> Street Side Software</a></p>

<!--- @@inject-end: ../../static/footer.md --->

<!---
    cspell:disableCompoundWords
    cspell:ignore  compoundwords stringlength errornumber
    cspell:ignore jsja goededag alek wheerd behaviour tsmerge QQQQQ ncode
    cspell:includeRegExp Everything
    cspell:ignore hte variabele alinea
    cspell:ignore mkdirp githubusercontent streetsidesoftware vsmarketplacebadge visualstudio
    cspell:words Verdana
    cspell:ignore ieeees beees treeees
    cspell:ignore amet
    cspell:ignore mycompany
-->
