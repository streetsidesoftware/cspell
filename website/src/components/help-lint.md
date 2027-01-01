---
# AUTO-GENERATED ALL CHANGES WILL BE LOST
# See `_scripts/gen-help.mts`
title: 'cspell lint --help'
format: md
---

```text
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
