# Multiple config files

## Why

Since 10.6.0, a config named with `--config` replaces the configs at the root and above it
([#9640](https://github.com/streetsidesoftware/cspell/pull/9640), see [Config search](../config-search/README.md)). A
user who wants the root's config as well has two ways back, and each has a cost:

- Import the root's config from the named config. That edits the named config, which doesn't work when it's shared or
  also used where the root's config shouldn't load.
- Pass `--stop-config-search-at`. That brings back every config up to a folder, not just the one the user wants.

Neither lets users choose, on the command line, which configs load and in what order. Naming each config is the way
most users would understand: they control which configs load, and which one overrides which.

Today `--config` takes one file. Given twice, the last one replaces the first, with no message.

Every command that reads a config should support this in the end. This design starts with `cspell lint`, the command
the 10.6.0 change affects. The other commands can follow one at a time, so nothing here should rule them out.

Out of scope:

- A config setting for this. `import` already lets a config file load others.
- A change to how configs are merged.

## Overview

Being explored. These shapes are placeholders.

### Approach A: `--config` can be given more than once

```sh
cspell lint --config cspell.json --config cspell.ci.json "**"
```

cspell merges the named configs in the order given, and each one overrides the ones before it. The result is the
config cspell starts with. The search for each file's config works as it does with one named config.

- Many `lint` flags can already be given more than once, such as `--exclude` and `--stop-config-search-at`.
- Every command that reads a config has `--config`, so the same flag carries over to them.
- It changes what a repeated `--config` does. Today a later `--config` replaces an earlier one, such as one added to
  the end of an npm script. With this, the two merge.

### Approach B: keep `--config` to one file, and add a flag for more

```sh
cspell lint --config cspell.ci.json --config-add cspell.json "**"
```

- A repeated `--config` keeps its meaning.
- The order of the files across two flags isn't visible on the command line, so cspell has to fix it, such as the
  added files first. Users choose which files load, but not fully the order.
- Every command would need the second flag too.

### Approach C: one `--config` value that lists several files

```sh
cspell lint --config "cspell.json,cspell.ci.json" "**"
```

- A single value keeps the "last one replaces" meaning of a repeated flag.
- A separator has to be chosen, and file names can contain it.
- No other `lint` flag takes a list in one value.
