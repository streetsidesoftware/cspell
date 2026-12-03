# Trust

## Why

People want to choose which config code cspell runs. A cspell config file can be JavaScript or TypeScript, and loading
one runs its code. Today cspell runs the code in every config file it loads, and there's no way to limit that to the
files named with `--config`.

This is part of the v11 work tracked in [#9412](https://github.com/streetsidesoftware/cspell/issues/9412).

## Overview

`--no-trust` limits the config code cspell runs to the config files named with `--config`.

```sh
cspell lint --no-trust --config ./cspell.config.mjs "**"
```

Here cspell runs the code in `cspell.config.mjs` and in the config files it imports. Other JavaScript and TypeScript
config files don't run, whether cspell finds them by searching or a found config imports them. JSON, YAML, and TOML
config files load as before.

### Named config files load first

cspell loads the config files named with `--config`, with the files they import, before anything else. Then it stops
trusting config code: no config file it reads after that can run code. A file that's already loaded isn't loaded again.

The reason: the named files are the user's choice, and their imports are part of that choice. Loading them first draws
the line in one place, at the point where cspell starts looking for config files on its own.

Without `--config`, nothing is named, so no config code runs.

### Reporters named in config

A reporter named in a config file that wasn't given with `--config` doesn't load. Reporters named with `--reporter` or
in a `--config` file still load.

The reason: a reporter is code too, and the flag's promise is that only code the user named runs. Adding reporters
later would change what a working `--no-trust` run does. Including them now can be undone later without breaking
anyone.

### The default changes in v11

In v10, cspell trusts config code by default, as it does today, and `--no-trust` is how to opt out. In v11, the default
becomes untrusted, and `--trust` is how to opt in.

The reason: running config code becomes something the user asks for.
