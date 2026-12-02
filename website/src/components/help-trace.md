---
# AUTO-GENERATED ALL CHANGES WILL BE LOST
# See `_scripts/gen-help.mts`
title: 'cspell trace --help'
format: md
---

```text
Usage: cspell trace [options] [words...]

Trace words -- Search for words in the configuration and dictionaries.

Options:
  -c, --config <cspell.json>  Specify a configuration file to use. This
                              option can be used multiple times.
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
