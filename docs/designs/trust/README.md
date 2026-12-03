# Trust

## Why

People want to choose which config code cspell runs. A cspell config file can be JavaScript or TypeScript, and loading
one runs its code. Today cspell runs the code in every config file it loads, and there's no way to limit that to the
files named with `--config`, or to turn it off.

This is part of the v11 work tracked in [#9412](https://github.com/streetsidesoftware/cspell/issues/9412).

## Overview

Trust has three levels. Each one sets which config code cspell runs:

| Level          | Config code that runs                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `--trust`      | All of it, as today.                                                                                             |
| `--no-trust`   | The config files named with `--config` and what they import, and the reporters those files or `--reporter` name. |
| `--zero-trust` | None.                                                                                                            |

Config code is a JavaScript or TypeScript config file or a reporter, except [cspell's own files](#cspells-own-files).
JSON, YAML, and TOML config files load at every level.

```sh
cspell lint --no-trust --config ./cspell.config.mjs "**"
```

Here cspell runs the code in `cspell.config.mjs` and in the config files it imports. Other JavaScript and TypeScript
config files don't run, whether cspell finds them by searching or a found config imports them.

### Named config files load first

With `--no-trust`, cspell loads the config files named with `--config`, with the files they import, before anything
else. Then it stops trusting config code: no config file it reads after that can run code. A file that's already loaded
isn't loaded again.

The reason: the named files are the user's choice, and their imports are part of that choice. Loading them first draws
the line in one place, at the point where cspell starts looking for config files on its own.

Without `--config`, nothing is named, so no config code runs.

### Zero trust

`--zero-trust` runs no config code, not even from the files named with `--config`. Setting the environment variable
`CSPELL_ZERO_TRUST=true` has the same effect.

The reason: a named config can import others. With `--config cspell.ci.json`, where `cspell.ci.json` imports a
JavaScript config, `--no-trust` runs that import, because it's part of what was named. `--zero-trust` is for runs where
no config code should run, whatever the named files import.

### Reporters named in config

| Level          | Reporters that load                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `--trust`      | All of them, as today.                                                                          |
| `--no-trust`   | Those named with `--reporter`, in a `--config` file, or in a file it imports, and cspell's own. |
| `--zero-trust` | cspell's own.                                                                                   |

The reason: a reporter is code too, and the promise of each level covers all config code. Adding reporters later would
change what a working `--no-trust` run does. Including them now can be undone later without breaking anyone.

### cspell's own files

Code in cspell's own files runs at every level, such as its built-in reporters and its bundled default config.

The reason: running cspell already trusts its own code.

### The default changes in v11

In v10, the default is `--trust`, as cspell behaves today. In v11, the default becomes `--no-trust`, and `--trust` is
how to opt in to running all config code.

The reason: running config code becomes something the user asks for.

### Order of precedence

Settings apply from the most general source to the most specific. A more specific source overrides a more general one:

| Source                       | Applies to                     |
| ---------------------------- | ------------------------------ |
| Defaults                     | Every run.                     |
| Environment variables        | Every run in that environment. |
| Config files                 | A project or a folder.         |
| The command line and the API | One run.                       |

Config files have an order of their own, described in [Config search](../config-search/README.md).

Trust follows the same order, with one rule: the first source that sets the trust level can set any level, higher or
lower than the default. Every source after it can only lower the level. The default isn't a setting: it applies only
when no source sets a level.

The reason: the environment is set by whoever controls where cspell runs, such as a CI service or a developer's shell.
The command line often comes from the project's own files, such as a script in `package.json`. A limit set where cspell
runs holds, whatever the project's scripts ask for.
