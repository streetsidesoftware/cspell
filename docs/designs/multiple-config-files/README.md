# Multiple config files

## What

Let `cspell lint` load more than one config file specified on the command line. Every command that reads a config should
support this in the end. This design starts with `cspell lint`, and the other commands can follow one at a time.

## Why

Users need explicit control over which config files are loaded. Today there's no easy way to load more than one,
short of writing a config file that imports the configs they want.

It's an issue now because, since 10.6.0, the config search stops when a config is specified with `--config`
([#9640](https://github.com/streetsidesoftware/cspell/pull/9640), see [Config search](../config-search/README.md)).
That made loading more than one config file harder.

## Overview

`--config` can be specified more than once:

```sh
cspell lint --config cspell.json --config cspell.ci.json "**"
```

Specifying each config on the command line is an intuitive way to load more than one.

The specified configs merge as if one config imported them, in the order specified. The example above gives the same
result as a config that imports `cspell.json` and then `cspell.ci.json`. Users who write that config today already know
the rules. They cover every setting, including those that apply to the whole run, such as `files` and `ignorePaths`.
Paths and globs resolve against each config's own folder.

The config found for each file still merges on top, so a closer config overrides every specified config.

In the example above, if `cspell.ci.json` sets `language: en` and `i18n/de/cspell.json` sets `language: de`, files in
`i18n/de/` are checked as German.

This keeps how a specified config works today. With one specified config, nothing changes.

A specified config can also be the closer config for some files. It then merges on top again, like any closer config:

```sh
cspell lint --config packages/foo/cspell.json --config cspell.ci.json "**"
```

Files in `packages/foo/` get the foo config over `cspell.ci.json`. An imported config that the search finds again
already behaves this way, and specified configs follow the same rule.
