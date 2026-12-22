# Trust

## Goal

Control what config files are allowed to do, such as run code, by setting a trust level from the command line or the
API.

## Why

A CSpell config file can be a JavaScript or TypeScript module. When CSpell finds one, it imports it, and that runs it
with the full permissions of whoever started CSpell. That was a fair trade when the person running CSpell was the person
who wrote the project: their config, their code, their machine.

That's no longer the typical case. CSpell runs in CI on every change, inside coding agents checking their own edits, and
against repositories cloned just to be checked. In each case, the files being checked, and the config files that come
with them, were written by someone other than the person or service running CSpell. Running a spell checker shouldn't
mean running code shipped by the thing being checked. Today it does, and there's no way to say "use this project's
words and settings, but don't execute anything it ships."

The closest workaround, `--config` with `--no-config-search`, throws away the project's JSON, YAML, and TOML configs
along with its code. Then the check no longer reflects the project's own settings.

This feature gives the person running CSpell that control. They choose which config code runs, keep the project's
declarative settings, and know nothing unexpected executes. In v11, running a project's config code becomes opt-in.

This is part of the v11 work tracked in [#9412](https://github.com/streetsidesoftware/cspell/issues/9412).

## Overview

A trust level controls which config code CSpell runs. Config code is a JavaScript or TypeScript config file, or a
reporter. JSON, YAML, and TOML config files load at every level.

| Level  | Config code that runs                                              |
| ------ | ------------------------------------------------------------------ |
| `full` | All of it, as today.                                               |
| `low`  | The configs named on the command line, and everything they import. |
| `zero` | None.                                                              |

CSpell's own code, such as its built-in reporters and its bundled default config, runs at every level.

```sh
cspell lint --low-trust -c ~/org/cspell.config.mjs "**"
```

At `low`, CSpell loads the named configs first, then runs no other config code for the rest of the run. Here the org
config runs. The project's JavaScript and TypeScript configs, which CSpell finds later, don't.

Naming a config is the choice to trust it, and everything it brings in. The alternative was to decide for each file by
where it lives. The two differ only when a named config imports a JavaScript file from the project, which runs here.
That difference wasn't worth the extra code and rules.

The names in this design are placeholders until the CLI part, except `--no-env-substitution`.

### Reporters

At `low`, a reporter loads when it's given with `--reporter`, or when a config named on the command line lists it. A
reporter listed in a config that CSpell finds doesn't load.

### Environment variables in config paths

CSpell replaces `${env:NAME}` in a config file's paths only at `full`. At `low`, a named JavaScript config can read
environment variables itself, so the replacement isn't needed.

The flag `--no-env-substitution` disables the replacement at `full` too. It's a separate setting, so it can ship before
the trust levels.

When the level or the flag stops the replacement, the path is handled like any other path that isn't found. The other
placeholders, such as `~` and `${root}`, work at every level.

### Skipped config code

CSpell reports the config code it skips. A skip isn't an error and doesn't change the exit code, so a project can be
checked even when some of its config code doesn't run.

### Setting the level

One setting holds the level. A flag, an environment variable, and the API set it, and `--trust`, `--low-trust`, and
`--zero-trust` are shorthands for its levels. A file named through the API counts as named on the command line.

A config file can't set the level. Configs merge, and it isn't settled whose level would apply when they disagree.
Support can be added later without breaking anyone.

### The default changes in v11

In v10, the default is `full`, as CSpell behaves today. In v11, the default becomes `low`. There, `--trust` is how to
opt in to running all config code and to replacing `${env:NAME}` in config paths.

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
