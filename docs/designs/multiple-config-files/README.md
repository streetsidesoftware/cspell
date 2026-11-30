# Multiple config files

## Why

Users need explicit control over which config files are loaded. Today there's no easy way to load more than one,
short of writing a config file that imports the configs they want.

It's an issue now because, since 10.6.0, the config search stops when a config is named with `--config`
([#9640](https://github.com/streetsidesoftware/cspell/pull/9640), see [Config search](../config-search/README.md)).
That made loading more than one config file harder.

Every command that reads a config should support this in the end. This design starts with `cspell lint`. The other
commands can follow one at a time.

## Overview

`--config` can be given more than once:

```sh
cspell lint --config cspell.json --config cspell.ci.json "**"
```

Naming each config on the command line is an intuitive way to load more than one.

The named configs merge as if one config imported them, in the order given. They follow the import rules:

- Lists, such as `words`, `files`, and `ignorePaths`, are combined.
- Any other setting, such as `language` or `useGitignore`, comes from the last named config that sets it.
- Paths and globs resolve against each config's own folder.

The example above gives the same result as a config that imports `cspell.json` and then `cspell.ci.json`. Users who
write that config today already know the rules. Settings that apply to the whole run, such as `files`, `ignorePaths`,
and `reporters`, follow the same rules.

The config found for each file still merges on top, so a closer config overrides every named config.

In the example above, if `cspell.ci.json` sets `language: en` and `i18n/de/cspell.json` sets `language: de`, files in
`i18n/de/` are checked as German.

This keeps how a named config works today. With one named config, nothing changes.

A named config can also be the closer config for some files. It then merges on top again, like any closer config:

```sh
cspell lint --config packages/foo/cspell.json --config cspell.ci.json "**"
```

Files in `packages/foo/` get the foo config over `cspell.ci.json`. An imported config that the search finds again
already behaves this way, and named configs follow the same rule.

The rest of the overview is being worked through.
