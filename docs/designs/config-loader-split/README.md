# Config loader split

This design is temporary. It guides a series of PRs, and is removed once the last phase lands. The code is the source
of truth.

## What

Restructure the config loader and how it carries the paths of imports, reporters, and dictionaries written in config
files. The work also changes how config errors are reported, changes the glob root of config files with no `version`,
and adds `${root}` to paths.

## Why

The config loader does five jobs in one place: it finds config files, reads them, resolves the paths written in them,
normalizes each file's settings, and loads the graph of imports. Resolving paths has no home of its own. Imports,
reporters, and dictionary paths each resolve in their own place, in their own way, and other paths, such as the cache
location, have their own handling again.

That became a problem when `${env:NAME}` substitution was added to config paths (see
[Placeholders in config paths](../config-placeholders/README.md)). A path now has a raw form, as written, and a resolved
form, and a substitution can fail. To carry that, a collector of errors is passed down through normalizing, the raw
path travels as a separate parameter beside the resolved one, and code that hits a failure returns a dummy value so the
caller can keep going. Each fix to how a failed path is reported has added parameters. The code is hard to follow, and
the next change, `${root}` in paths, would add more of the same.

One goal runs through this work: `cspell --root <folder>` works as if cspell ran from `<folder>`. The `--root` flag runs
cspell against another location without changing the current directory. Paths typed on the command line to control the
run, such as `--config` and `--file-list`, stay relative to the current directory.

## Overview

The loader is split by job, and a path written in a config file becomes a value of its own:

- **A file reference** holds a path written in a file: the raw path, where it resolves, and any errors. The parts
  always travel together.
- **A per-file resolver** turns a raw path into a file reference. One is made for each config file. It knows
  everything about a path written in that file: whether `${env:NAME}` may be replaced, what a relative path resolves
  against, and how to look the file up.
- **Normalizing** a config file's settings takes the file and its resolver, and returns settings whose paths are file
  references.
- **The loader** loads the graph of imports, merges the results, and decides whether a config file is rejected. It
  reads the errors from the file references it gets back. Nothing collects errors on the side.
- **The reader** reads and caches config files, and knows which ones are trusted. Nothing in it depends on paths or
  placeholders.
- **The config loader context** holds what the run supplies: the environment variables, the working directory, the root,
  and whether the legacy glob behavior is enabled. Path resolution uses it, so a path can use `${root}`. The glob root
  rules only ask it whether a root was specified. cspell-lib reads these only through the config loader context.

The decisions:

- **Errors ride on the data.** A failure is recorded on the file reference that has it. The functions between the
  resolver and the loader pass references along and don't need to know about errors. The loader gathers them once, at
  the end. A flag or a collector passed down the same calls would keep the problem this design removes. An error that
  isn't about a path, such as a bad setting value, is an error of the config file being read: it's reported against that
  file, and the file is rejected. A catch around each config file stays as the backstop, so anything that still throws
  rejects the file and users never see a stack trace.
- **The raw path and the resolved path are a pair.** A substituted path never travels without its raw path, so code
  that reports or shows a path always has the raw one at hand, as the placeholders design requires.
- **One resolver per config file.** Everything about a path depends on the file it's written in, plus the run. Handing
  normalizing one object for that replaces the config file URL plus the extra parameters it takes today.
- **Glob roots and paths are separate tracks.** Each has its own steps, and neither waits on the other. The config
  loader context is the only thing both use. See [Phases](#phases).

## File references

A file reference holds:

- the raw path, as written, before placeholders are replaced;
- the URL it resolves to, when it can be resolved;
- the errors that stop it from being used, if any.

A path whose placeholders can't be replaced has no URL. A substituted local path that names a missing file has a URL
and an error.

Every path that can hold `${env:NAME}` gets one: imports, reporters, and a dictionary's `path` and `btrie`. A
dictionary's raw path is its `path` or `btrie` joined with the legacy `file` field, as today.

## Resolving

A raw path goes through two steps, as the placeholders design describes: its placeholders are replaced, then it's
resolved. The resolver does both. It never throws: a failure becomes an error on the reference.

Paths resolve in one of two ways:

- **Relative only**, for dictionaries. The path resolves against the config file without looking at the file system.
  Dictionaries are opened only when used, and a path without a substitution isn't checked when the config file is
  read.
- **Found**, for imports and reporters. The path is looked up, as a module or a file, and must exist.

A substituted dictionary path that names a local file is checked when the config file is read, as the placeholders
design requires. That check needs the file system, so it happens once per config file, after normalizing, on the
references that need it.

## The config loader context

The config loader context holds what the run supplies to config loading: the environment variables that `${env:NAME}`
reads, the working directory, the root, and whether the legacy glob behavior is enabled (see [Glob roots](#glob-roots)).
Each loader has one.

The placeholder `${root}` stands for the root folder: the folder specified with `--root` or `CSPELL_ROOT`, or else the
current working directory. Globs already support it. Phase 6 adds it to paths. The root comes from the run, not from the
config file. A path with `${root}` must be resolved when the config file is read, because an import is read right away.
So the same config file can resolve differently under two roots.

There is one root. `--root` and `CSPELL_ROOT` specify it the same way, as the release notes for `CSPELL_ROOT` say. When
no root is specified, `${root}` in a path is the working directory.

### One global config loader context

There is one global config loader context, used by the shared loader and by the functions that load settings without
being handed a loader. The shared loader exists because loading settings moved from the caller into the library. Most
callers want the settings for a file, not the details of how a config file is found, read, and resolved, and spell
checking uses only the flattened settings. Every known caller needs exactly one context.

The process owner, such as the CLI, sets the global config loader context. Setting it clears every cache that depends on
it. Every other caller uses it without seeing it. Until it's set, the global config loader context comes from the
process: its environment variables and working directory, with no root specified. A caller that never sets it sees what
it sees today.

A caller that needs more than one context, such as a language server with several workspace folders, creates its own
loaders, each with its own context. It uses only the functions that take a loader, and keeping off the ones that use the
global config loader context is its own responsibility. The global loader doesn't try to serve both kinds of caller at
once: that would add state to it that every caller pays for.

### No environment variables as a channel

The root reaches cspell-lib only through the config loader context, never through an environment variable. Today `cspell
lint` hands `--root` to cspell-lib by setting `CSPELL_GLOB_ROOT`, and cspell-lib reads it back to pick the glob root of
some config files and the folder that dictionary paths in settings passed to the API resolve against. That goes away. A
variable set in the environment changes the settings of every API caller in the process, with nothing in the call to
show why and no obvious way to opt out. `${env:NAME}` in a config file is different: whoever writes it asks for the
value. The command line is the boundary: it reads variables such as `CSPELL_ROOT` as user input, and passes them on.

## Glob roots

When `--root` is specified, a config file with no `version` and no `globRoot` takes the root as its glob root, instead
of making its globs relative to the config file. That was an accident, not a step in moving away from version 0.1. It
breaks the `--root` goal: run from `<folder>`, the same config's globs are relative to the config file. It changes a
result only when the glob root the config takes without `--root` isn't the root. Few people pass `--root` on the command
line, but cspell-action always passes a root.

A config in `.vscode` with no version took the working directory as its glob root, or the `--root` folder when one was
specified, until [#9838] fixed it. That was the least predictable rule of all. The same config gave one result from the
repo root and another from each workspace folder, and it made no sense for nested workspaces.

A glob root is resolved when files are matched, not when the config file is read. That keeps it apart from path
resolution. A glob root that starts with `${cwd}` or `${root}` keeps the placeholder, and the glob matcher resolves it
when files are matched: `${root}` against the root its caller gives it, and `${cwd}` against the working directory. Lint
gives its root, or else the working directory. The legacy rules keep that timing. Version 0.1 takes `${root}` when a
root was specified, else `${cwd}`, as today. A config with no version takes `${root}` while the switch applies and a
root was specified. The loader only asks whether a root was specified, never for its value.

People want behavior that is consistent, predictable, and reliable. The decisions:

- **`.vscode` behaves like `.config`.** A config in either folder takes the folder above as its glob root. This is a
  fix, made now.
- **The accident moves behind a switch, `legacyGlobBehavior`.** It's enabled by default in v10, disabled by default in
  v11, and removed in v12. Marking the change as breaking and leaving people to work out what moved isn't a way
  through. The switch and its warning are.
- **The switch comes from the run, like the root.** It's part of the config loader context. The command line gets an
  option for it, so a local run can match CI, and cspell-action keeps passing the root as today and passes the switch
  from an input. It isn't a config setting: someone who edits their config sets `"globRoot": "${root}"` instead.
- **A warning shows the way.** While the switch is enabled, it warns once for each config file whose globs it moves, and
  names the file. That's a config with no `version` and no `globRoot`, when a root was specified, the glob root it takes
  without the switch isn't the root, and it has a glob whose matches depend on its glob root. A config the switch
  doesn't change gets no warning, so a glob that matches at any depth, such as `**/*.md` or an ignore glob like
  `node_modules`, doesn't count. The warning gives both fixes: `"globRoot": "${root}"` keeps the legacy behavior, and a
  `globRoot` that names the folder used without the switch, such as `.`, takes the new one.
- **The loader records the warning, and the run reports it.** The config loader records each warning as data on the
  config file it's about: the file's URL and the `globRoot` it suggests. cspell writes the text that names `--root`. A
  reporter gets the warning as data too, so it can tell which file it came from. That leaves room for a later option
  that treats warnings as errors.

## Phases

Each step is one PR, and cspell can be released after any of them. Glob roots and paths are separate tracks, and
neither waits on the other. Within a track, each step lands before the next starts.

The config loader context is the only point of contact. Glob roots step 2 needs it for the root and the switch. Paths
phase 6 needs it for the root, the environment variables and the working directory. Whichever lands first creates it.

### Glob roots

1. **The `.vscode` fix.** A config file in `.vscode` gets its glob root the way one in `.config` gets it.
2. **The config loader context.** The loader gets a context that holds the root and the legacy switch. The lint API sets
   the global config loader context from its root and the switch, and the command line goes through it. That replaces
   `CSPELL_GLOB_ROOT` in cspell-lib: the glob root rules ask the config loader context whether a root was specified, and
   take `${root}`, which the glob matcher resolves as it does today. Nothing reads the variable after this step, the
   command line included: it was only the channel for `--root`. A relative dictionary path in settings passed to the API
   resolves against the working directory, as it does today when the variable isn't set: resolving those paths is the
   caller's job. The switch is enabled by default, so results don't change, unless someone set `CSPELL_GLOB_ROOT` by
   hand. An API user who needs separate settings in one process creates their own loader.
3. **The switch's options and its warning.** The lint API and the command line get an option for the switch, and the
   warning shows while it's enabled. cspell-action then releases with an input for it.

In v11 the switch is disabled by default. In v12 it's removed.

### Paths

1. **File references and the resolver, for reporters.** Reporters are the smallest case, so the shape is reviewed
   without the rest in the way. Other paths keep the old route for now.
2. **Dictionary paths.** The dictionary definition holds file references, and the dictionary loader reads the raw path
   and the error from them.
3. **Imports.** Import paths become file references. The error collector and its parameter are removed.
4. **Normalizing.** Normalizing a config file becomes a step of its own that returns the settings and their errors. The
   loader keeps the graph, the merge, and the rejection.
5. **The reader.** Reading, caching, and trust move out of the loader. This phase doesn't depend on the others.
6. **`${root}` in paths.** The config loader context holds the environment variables and the working directory too. The
   resolver reads them and the root from it, and replaces `${root}` like the other anchors. This is a feature, and it
   updates [Placeholders in config paths](../config-placeholders/README.md), which says anchors don't change.

Phases 1 to 3 remove the collector. Phases 4 and 5 finish the split. Phase 6 needs the resolver from phases 1 to 3,
but not phases 4 and 5.

[#9838]: https://github.com/streetsidesoftware/cspell/issues/9838
