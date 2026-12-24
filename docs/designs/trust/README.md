# Trust

## Goal

Control what config files are allowed to do, such as run code, by setting a trust level from the command line, an
environment variable, or the API.

## Why

CSpell often checks projects written by someone else: in CI, inside coding agents, and in repositories cloned just to
be checked. A JavaScript or TypeScript config in such a project is code, and CSpell runs it.

Sometimes only the project's words and settings are wanted, not its code. The closest option today is `--config` with
`--no-config-search`, which ignores the project's JSON, YAML, and TOML configs too.

With trust levels, CSpell can use those configs and skip the code. In v11, running a project's config code becomes
opt-in.

This is part of the v11 work tracked in [#9412](https://github.com/streetsidesoftware/cspell/issues/9412).

## Overview

A trust level controls which config code CSpell runs. Config code is a JavaScript or TypeScript config file, or a
reporter. JSON, YAML, and TOML config files load at every level, with two exceptions:

- A file that uses `${env:NAME}` in a path is rejected below `full`. See
  [Environment variables in config paths](#environment-variables-in-config-paths).
- A file that imports config code that isn't allowed to run gives an error. See
  [Skipped config code](#skipped-config-code).

| Level  | Config code that runs                                              |
| ------ | ------------------------------------------------------------------ |
| `full` | All of it, as today.                                               |
| `low`  | The configs named on the command line, and everything they import. |
| `zero` | None.                                                              |

CSpell's own code, such as its default reporter and its bundled default config, runs at every level.

```sh
cspell lint --trust-level low -c ~/org/cspell.config.mjs "**"
```

Use `low` to check a folder that isn't trusted. A config that the user names can run code, and a config that CSpell
finds can't.

At `low`, CSpell loads the named configs first, then runs no other config code for the rest of the run. Here the org
config runs. The project's JavaScript and TypeScript configs, which CSpell finds later, don't.

Naming a config is the choice to trust it, and everything it brings in. The alternative was to decide for each file by
where it lives. The two differ only in what a named config brings in: here, all of it runs, wherever it lives. That
difference wasn't worth the extra code and rules.

A config named by `CSPELL_CONFIG_PATH` or `CSPELL_DEFAULT_CONFIG_PATH` counts as named on the command line. Setting
either one is a choice of that exact file, just like `--config`.

The user's global config, where `cspell link` adds imports, gets no special treatment. The JSON, YAML, and TOML configs
it imports apply at every level. Its JavaScript and TypeScript imports run only at `full`.

### Reporters

At `low`, a reporter loads when it's given with `--reporter`, or when a config named on the command line lists it. A
reporter listed in a config that CSpell finds doesn't load.

That includes `@cspell/cspell-json-reporter`, although it's installed with CSpell. The user can still choose it, with
`--reporter` or in a named config. At `low`, a config that CSpell finds doesn't make that choice for them.

### Environment variables in config paths

CSpell replaces `${env:NAME}` in a config file's paths only at `full`. At `low`, a named JavaScript config can read
environment variables itself, so the replacement isn't needed.

The flag `--no-env-substitution` disables the replacement at `full` too. It's a separate setting, so it can ship before
the trust levels.

When the level or the flag disables the replacement, no environment variable is found. A config file that uses one is
rejected with an error, the same as when the variable isn't set. The other placeholders, such as `~` and `${root}`, work
at every level.

### Skipped config code

CSpell always reports the config code it skips, once for each file. Without the report, nothing would explain why a
project's words and settings don't apply. The report names the file and the trust level, which is enough to look up. It
gives no advice, because the advice could be wrong.

A skip isn't an error and doesn't change the exit code, so a project can be checked even when some of its config code
doesn't run.

The config search goes on after a skip, as if the file weren't there. Another config in the same folder, or one in a
parent folder, can apply in its place.

An import is different. When a config that CSpell finds imports a JavaScript or TypeScript file, that's an error, the
same as an import that can't be found. The config asks for a file that CSpell can't load.

### Setting the level

One setting holds the level. The flag `--trust-level <level>`, the environment variable `CSPELL_TRUST_LEVEL`, and the
API set it.

The levels are `full`, `low`, and `zero`. The flag and the variable also accept `none` and `0` for `zero`, but only
`zero` is documented. Any other value is an error.

There is no short flag such as `--trust`. In `cspell lint --trust low "**"`, `low` would be read as another glob, and
the run would use full trust without an error.

A file named through the API counts as named on the command line.

A config file can't set the level. Configs merge, and it isn't settled whose level would apply when they disagree.
Support can be added later without breaking anyone.

### The default changes in v11

In v10, the default is `full`, as CSpell behaves today. In v11, the default becomes `low`. There, `--trust-level full`
is how to opt in to running all config code and to replacing `${env:NAME}` in config paths.

The files being checked are often written by someone else, as the Why describes, so running their code should be a
choice.

### Other hosts keep their own default

The VS Code extension follows workspace trust. The ESLint plugin keeps running config code, because ESLint already runs
the project's own JavaScript config. Other programs that use the API pass a level, or get the same default as the
command line.

This departs from [Same config, same result](../../design-principles.md#same-config-same-result): with the v11 default,
the command line can skip a JavaScript config that the ESLint plugin runs.

### Order of precedence

Settings apply from the most general source to the most specific. A more specific source overrides a more general one:

| Source                       | Applies to                     |
| ---------------------------- | ------------------------------ |
| Defaults                     | Every run.                     |
| Environment variables        | Every run in that environment. |
| Config files                 | A project or a folder.         |
| The command line and the API | One run.                       |

Config files have an order of their own, described in [Config search](../config-search/README.md).

Trust follows the same order, with one difference: once a source sets the level, a later source can only lower it. A
default isn't a setting, so the first source can raise or lower it.

A level set in the environment, such as by a CI service, then holds for every command that runs there, including a
script in `package.json`.
