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

A trust level sets which config code CSpell runs from the folder being checked: the root. The root is where CSpell
runs, or the folder given with `--root` or `CSPELL_ROOT`.

| Level  | Config code under the root that runs      |
| ------ | ----------------------------------------- |
| `full` | All of it, as today.                      |
| `low`  | Only the files named on the command line. |
| `zero` | None.                                     |

Config code is a JavaScript or TypeScript config file or a reporter, except [CSpell's own files](#cspells-own-files).
JSON, YAML, and TOML config files load at every level.

The level also sets whether config files can use
[environment variables](#environment-variables-in-config-paths) in their paths.

```sh
cspell lint --low-trust -c ~/org/cspell.config.mjs "**"
```

Here CSpell runs the org config, and the files it imports from outside the root. The project's JavaScript and
TypeScript config files don't run, whether CSpell finds them or a config imports them.

A file named through the API counts as named on the command line. The names in this design are placeholders until the
CLI part, except `--no-env-substitution`.

### Trust follows where a file lives

A file under the root runs only as the root's level allows, whoever names or imports it.

The reason: the files under the root belong to the project being checked. What they import is the project's choice, not
the choice of whoever runs CSpell.

### Outside the root, only named files

A file outside the root runs at `full` and `low` when it's named on the command line, and so do the files it imports
from outside the root. Configs found above the root, and files that a config under the root imports from outside it,
follow the root's level, even when that config is named. At `zero`, no config code runs, wherever it lives.

```sh
cd ~/work
cspell lint --low-trust --root clone -c cspell.config.mjs "**"
```

Here `~/work/cspell.config.mjs` runs, and the clone's JavaScript configs don't. Without `-c`, it doesn't run, because
CSpell found it rather than the command line naming it.

The reasons: naming a file on the command line is an explicit choice, so it's what grants trust outside the root. A
config found above the root wasn't chosen, so it counts as it would under the root, and running from a subfolder
doesn't change which found configs run. And `zero` means what its name says.

### One setting

One setting holds the level. A flag, an environment variable, and the API set it, and `--trust`, `--low-trust`, and
`--zero-trust` are shorthands for its levels.

The reason: a later source can only lower the level, and that needs one ordered value: `full`, `low`, `zero`. With
separate switches, "lower" has no clear meaning.

### Reporters

A reporter named in a config counts as something that config imports. At `low`, a reporter under the root loads only
when named with `--reporter`, and a reporter outside the root loads only when `--reporter` names it or a named config
outside the root names it. A config under the root never picks one, even when it's named. At `zero`, only
CSpell's own reporters load.

The reason: a reporter is code. Whoever runs CSpell chooses it, not the project being checked.

### Environment variables in config paths

CSpell replaces `${env:NAME}` in the paths of a config file only at `full`. At `low` and `zero`, it never does, not even
in a config file named on the command line.

The replacement also has a setting of its own, enabled by default. The flag `--no-env-substitution` or the API can
disable it at `full`. Enabling it doesn't bring the replacement back at `low` or `zero`.

A path whose `${env:NAME}` isn't replaced is handled like any other path that isn't found. What CSpell does then is the
same at every level, and isn't part of this design.

The other placeholders, `~`, `${userHome}`, `${cwd}`, and `${root}`, work at every level.

The reason: at `low`, a JavaScript config named on the command line runs, and it can read environment variables itself.
So no one needs the replacement there, and one rule for every config file is simpler.

The flag's name says exactly what it disables. CSpell still reads its own environment variables, such as
`CSPELL_CONFIG_PATH`.

[Placeholders in config paths](../config-placeholders/README.md) describes how the replacement works.

### Skipped config code

When a level stops config code, CSpell skips it and reports the skip. A skip isn't an error and doesn't change the exit
code.

The reason: checking a project shouldn't fail because some of its config code didn't run.

### CSpell's own files

Code in CSpell's own files runs at every level, such as its built-in reporters and its bundled default config.

The reason: running CSpell already trusts its own code.

### Config files don't set trust

The environment, the command line, and the API set the level. A config file can't.

The reason: configs merge, and it isn't settled whose trust setting applies when the project's config and the
runner's own config disagree. Leaving it out keeps that open, and adding it later breaks no one.

### Other hosts keep their own default

The VS Code extension follows workspace trust. The ESLint plugin keeps running config code. Other programs that use the
API pass a level, or get the same default as the command line.

The reason: each host already decides how far it trusts a folder, and ESLint already runs the project's own JavaScript
config. This departs from [Same config, same result](../../design-principles.md#same-config-same-result): with the v11
default, the command line can skip a JavaScript config that the ESLint plugin runs.

### The default changes in v11

In v10, the default is `full`, as CSpell behaves today. In v11, the default becomes `low`. There, `--trust` is how to
opt in to running all config code and to replacing `${env:NAME}` in config paths.

The reason: the typical run no longer checks content written by whoever runs CSpell, as the Why describes. The
default should fit that case, and running a project's config code should be a choice the person running CSpell makes.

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

The reason: the environment is set by whoever controls where CSpell runs, such as a CI service or a developer's shell.
The command line often comes from the project's own files, such as a script in `package.json`. A limit set where CSpell
runs holds, whatever the project's scripts ask for.
