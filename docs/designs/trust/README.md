# Trust

## What

Add a trust level that sets which config code CSpell runs. It applies to every command that searches for config files:
`lint`, `trace`, `check`, `suggestions`, and `dictionaries`. The level is set on the command line, in the environment,
or through the API, and not in a config file.

## Why

CSpell often checks projects written by someone else: in CI, inside coding agents, and in repositories cloned just to
be checked. A JavaScript or TypeScript config in such a project is code, and CSpell runs it.

Sometimes only the project's words and settings are wanted, not its code. Without trust levels, the closest option is
`--config` with `--no-config-search`, which ignores the project's JSON, YAML, and TOML configs too.

With trust levels, CSpell can use those configs and skip the code. In v11, running a project's config code becomes
opt-in.

This is part of the v11 work tracked in [#9412](https://github.com/streetsidesoftware/cspell/issues/9412).

## Overview

Config code is a JavaScript or TypeScript config file, or a reporter. JSON, YAML, and TOML config files load at every
level, with two exceptions:

- A file that uses `${env:NAME}` in a path is rejected below `full`. See
  [Environment variables in config paths](#environment-variables-in-config-paths).
- A file that imports config code that isn't allowed to run gives an error. See
  [Skipped config files](#skipped-config-files).

| Level  | Config files that are code                    | Reporters listed in a config file |
| ------ | --------------------------------------------- | --------------------------------- |
| `full` | All of them run.                              | All of them load.                 |
| `low`  | The specified ones run, with all they import. | From a specified config file.     |
| `zero` | None run. Specifying one is an error.         | None load.                        |

CSpell's own code, such as its default reporter and its bundled default config, runs at every level.

```sh
cspell lint --trust-level low --config ~/org/cspell.config.mjs "**"
```

Use `low` to check a folder that isn't trusted. A config that the user specifies can run code, and a config that CSpell
finds can't. Here the org config runs. The project's JavaScript and TypeScript configs, which CSpell finds, don't.

Specifying a config is the choice to trust it, and everything it brings in. The alternative was to decide for each file
by where it lives. The two differ only in what a specified config brings in: here, all of it runs, wherever it lives.
That difference wasn't worth the extra code and rules.

A config counts as specified when it's given with `--config`, through the API, or by `CSPELL_CONFIG_PATH` or
`CSPELL_DEFAULT_CONFIG_PATH`. Setting either variable is a choice of that exact file, just like `--config`.

At `zero`, a file that is code gives an error when it's specified, except with `CSPELL_DEFAULT_CONFIG_PATH`. That
variable's file is ignored whenever it can't be read.

That error applies to the API's `config` option too. A caller that wants its own config to run uses `low`, which still
skips the code that CSpell finds.

The user's global config, where `cspell link` adds imports, gets no special treatment. The JSON, YAML, and TOML configs
it imports apply at every level. Its JavaScript and TypeScript imports run only at `full`.

## Yarn Plug'n'Play

With Plug'n'Play, Yarn doesn't create `node_modules`. It writes a file, `.pnp.cjs`, that tells Node.js where each
package is. When a config sets `usePnP`, CSpell runs the nearest one, so that the config can import from those packages.

That file is code, so it follows the same rule as a config file that is code:

| Level  | A config that sets `usePnP`                                        |
| ------ | ------------------------------------------------------------------ |
| `full` | The Plug'n'Play file runs.                                         |
| `low`  | It runs for a specified config, and not for one that CSpell finds. |
| `zero` | It doesn't run.                                                    |

At `low`, the file is part of what a specified config brings in. That config can already import any JavaScript file, so
a separate rule for this one would only break imports.

When the file doesn't run, `usePnP` is ignored without an error. An import that only Plug'n'Play can find is then an
error, the same as any import that can't be found.

When CSpell is started through Yarn, such as with `yarn cspell`, Yarn has already loaded the file. The imports then work
at every level. The trust level covers what CSpell runs, not what was loaded before it started.

Once CSpell runs the file, it applies until the process ends. For a program that calls the API more than once, it also
applies to later calls, whatever their level.

## Reporters

The table above covers the reporters that config files list. At `low`, that includes `@cspell/cspell-json-reporter`,
although it's installed with CSpell: a config that CSpell finds doesn't choose the reporter for the user.

A reporter can also be specified directly:

- **With `--reporter`, at `full` and `low`:** any reporter loads.
- **With `--reporter`, at `zero`:** it must be `default`, or the name of a package installed with CSpell. The package is
  looked up from CSpell's own folder, not from the current folder. Anything else is an error, before any file is
  checked, so a run never finishes without a reporter that was asked for.
- **With the API's `reporter` option:** any reporter loads, at every level. The caller asks for it explicitly.

## Environment variables in config paths

CSpell replaces `${env:NAME}` in a config file's paths only at `full`. At `low`, a specified JavaScript config can read
environment variables itself, so the replacement isn't needed.

The flag `--no-env-substitution` disables the replacement at `full` too. It's a separate setting, because it's useful
without a trust level.

When the level or the flag disables the replacement, no environment variable is found. A config file that uses one is
rejected with an error, the same as when the variable isn't set. The other placeholders, such as `~` and `${root}`, work
at every level.

## Skipped config files

When CSpell skips a config file that it finds, the search goes on as if the file weren't there. Another config in the
same folder, or one in a parent folder, can apply in its place. A skip isn't an error and doesn't change the exit code,
so a project can be checked even when some of its config code doesn't run.

An import is different. When a config that CSpell finds imports a JavaScript or TypeScript file, that's an error, the
same as an import that can't be found. The config asks for a file that CSpell can't load.

CSpell will report each file it skips, once. Without the report, nothing explains why a project's words and settings
don't apply. The report names the file and the trust level, which is enough to look up. It gives no advice, because the
advice could be wrong. The trust level works without the report, so the report comes later, before the default changes
in v11.

## Setting the level

One setting holds the level. The flag `--trust-level <level>`, the environment variable `CSPELL_TRUST_LEVEL`, and the
API option `trustLevel` set it.

The levels are `full`, `low`, and `zero`. The flag and the variable also accept `none` and `0` for `zero`, but only
`zero` is documented. Any other value is an error.

There is no short flag such as `--trust`. In `cspell lint --trust low "**"`, `low` would be read as another glob, and
the run would use full trust without an error.

A config file can't set the level. Configs merge, and it isn't settled whose level would apply when they disagree.
Support can be added later without breaking anyone.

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

## The default changes in v11

In v10, the default is `full`, so nothing changes for a run that sets no level. In v11, the default becomes `low`.
There, `--trust-level full` is how to opt in to running all config code and to replacing `${env:NAME}` in config paths.

The files being checked are often written by someone else, as the Why describes, so running their code should be a
choice.

A Yarn project whose config needs Plug'n'Play for an import then gets an error when CSpell isn't started through Yarn,
such as from a global install. Starting it through Yarn works, and so does specifying the config.

## Other hosts keep their own default

The VS Code extension follows workspace trust. The ESLint plugin keeps running config code, because ESLint already runs
the project's own JavaScript config. A program that calls the `cspell` package passes a level, or gets the same default
as the command line.

This departs from [Same config, same result](../../design-principles.md#same-config-same-result): with the v11 default,
the command line can skip a JavaScript config that the ESLint plugin runs.
