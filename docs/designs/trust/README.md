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

## Where a search for a package starts

This part isn't settled yet. The order below is how CSpell works today. Which of these places a search may start from at
`low` and `zero` is being decided one category at a time.

The config loader keeps two lists of folders, because they answer different questions:

- **Where JavaScript may run:** a JavaScript or TypeScript config runs only when it is in one of these folders, or below
  one.
- **Where a search may start:** a search for a package starts only from one of these folders.

The first list exists today. The second is new. The lists can share folders, but neither follows from the other.

Only an import by package name starts a search. An import by path or URL names the file itself.

A config can import a package, such as a dictionary. CSpell looks for it from the most specific place to the most
general, and uses the first one it finds:

1. The folder of the config that asks for it, and the folders above it.
2. CSpell's own folder.
3. The global npm and Yarn folders.

The config's own folder comes first so that a project can install a newer dictionary than the one that ships with
CSpell. The default dictionaries are an exception. CSpell looks for those from its own packages, so a newer copy is used
only when a config imports it.

A search only goes up the folder tree, never down. Folders higher up are usually under more control than the ones deep
in the tree.

The places fall into categories. Each can be several folders, worked out for each run:

| Category                                | Folders                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| CSpell's own packages                   | One for each package that looks something up.                                             |
| Specified configs                       | One for each.                                                                             |
| Configs that a specified config imports | One for each.                                                                             |
| The user's global config                | One. `cspell link` saves full paths, so these need no search.                             |
| Configs that CSpell finds               | One for each.                                                                             |
| The global npm and Yarn folders         | One for each package manager.                                                             |
| The current folder                      | One. Used for a reporter specified with `--reporter`, and for a config loaded from a URL. |

Decided so far:

- **The global npm and Yarn folders:** a search may use them at every level, as it does today. The user chose what to
  install there, and it isn't part of the project being checked.
- **Configs that CSpell finds:** at `low` and `zero`, a search never starts from the folder of a found config. A
  dictionary that a found config imports has to be installed where CSpell is installed, or globally. `full` works as it
  does today.

This changes what works today at `low` and `zero`:

- With CSpell installed outside the project, a found config can't import a dictionary from the project's `node_modules`.
  The import is an error.
- With CSpell installed in the project, the project's own dictionaries are still found. A dictionary installed only in
  one package of a monorepo isn't.
- When a dictionary is installed in both places, the one installed with CSpell is used, not the project's.

An import by path, such as `./words/cspell-ext.json`, isn't a search, so it works as it does today.

## Yarn Plug'n'Play

This part isn't settled yet. It describes how CSpell and Plug'n'Play work together, and the approaches being explored.

With Plug'n'Play, Yarn doesn't create `node_modules`. It writes a file, `.pnp.cjs`, that tells Node.js where each
package is. The file is code. It can be loaded in several ways:

| How it's loaded                                                 | What loads it                     |
| --------------------------------------------------------------- | --------------------------------- |
| CSpell is started through Yarn, such as with `yarn cspell`.     | Yarn, before CSpell starts.       |
| A specified config, or the one found at startup, sets `usePnP`. | CSpell, when it reads the config. |
| A config found near a file sets `usePnP`.                       | CSpell, when it reads the config. |
| A JavaScript config or a reporter activates Plug'n'Play itself. | That code.                        |

Once loaded, Plug'n'Play stays active until the process ends.

The hosts differ in what they need:

- **The command line** makes one request in each process. It's often started through Yarn.
- **The API** can make many requests in one process, at different trust levels.
- **The VS Code extension** isn't started through Yarn. One process handles every folder in a window, so it can meet
  several Yarn projects. It has to keep checking when one config can't be used. It follows workspace trust, which can
  change while it runs.
- **The ESLint plugin** runs in a process that ESLint started.

The approaches being explored for `low` and `zero`:

- **Use Plug'n'Play only at `full`.** CSpell doesn't load the file, and stops with an error when Plug'n'Play is active.
  Then `yarn cspell` needs `--trust-level full`, also in v11, where `low` is the default.
- **Limit where a search for a package may start.** The config loader has a list of allowed folders, and a search starts
  only from those. Then `yarn cspell` can work at every level, and the same rule can apply to every host. See
  [Where a search for a package starts](#where-a-search-for-a-package-starts).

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

## Other hosts keep their own default

The VS Code extension follows workspace trust. The ESLint plugin keeps running config code, because ESLint already runs
the project's own JavaScript config. A program that calls the `cspell` package passes a level, or gets the same default
as the command line.

This departs from [Same config, same result](../../design-principles.md#same-config-same-result): with the v11 default,
the command line can skip a JavaScript config that the ESLint plugin runs.
