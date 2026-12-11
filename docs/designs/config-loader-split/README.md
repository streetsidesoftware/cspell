# Config loader split

This design is temporary. It guides a series of PRs, and is removed once the last phase lands. The code is the source
of truth.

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

The behavior is settled. This work changes the structure that carries it, and then adds `${root}`.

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
- **The context** holds what the run supplies: the environment variables, the working directory, and the root. The
  loader uses it, so a path can use `${root}`, and cspell-lib reads these only through the context.

The decisions:

- **Errors ride on the data.** A failure is recorded on the file reference that has it. The functions between the
  resolver and the loader pass references along and don't need to know about errors. The loader gathers them once, at
  the end. A flag or a collector passed down the same calls would keep the problem this design removes.
- **The raw path and the resolved path are a pair.** A substituted path never travels without its raw path, so code
  that reports or shows a path always has the raw one at hand, as the placeholders design requires.
- **One resolver per config file.** Everything about a path depends on the file it's written in, plus the run. Handing
  normalizing one object for that replaces the config file URL plus the extra parameters it takes today.
- **Refactors first, the feature last.** Each refactor lands on its own, with no change in behavior, so the existing
  tests check it. `${root}` in paths is the only change users notice, and the context only makes sense once
  something uses it.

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

## The context

The context holds what the run supplies to config loading: the environment variables that `${env:NAME}` reads, the
working directory, and the root. Each loader has one.

`${root}` stands for the root folder: the folder given with `--root` or `CSPELL_ROOT`, or else the current working
directory. Globs already support it. Phase 6 adds it to paths. The root comes from the run, not from the config file. A
path with `${root}` must be resolved when the config file is read, because an import is read right away. So the same
config file can resolve differently under two roots.

### One global context

There is one global context, used by the shared loader and by the functions that load settings without being handed a
loader. The shared loader exists because loading settings moved from the caller into the library. Most callers want
the settings for a file, not the details of how a config file is found, read, and resolved, and spell checking uses
only the flattened settings. Every known caller needs exactly one context.

The process owner, such as the CLI, sets the global context. Setting it clears every cache that depends on it. Every
other caller uses it without seeing it. Until it's set, the global context comes from the process: its environment
variables and working directory, with no root given. A caller that never sets it sees what it sees today.

A caller that needs more than one context, such as a language server with several workspace folders, creates its own
loaders, each with its own context. It uses only the functions that take a loader, and keeping off the ones that use
the global context is its own responsibility. The global loader doesn't try to serve both kinds of caller at once: that
would add state to it that every caller pays for.

### No environment variables as a channel

The root reaches cspell-lib only through the context, never through an environment variable. Today `cspell lint`
hands `--root` to cspell-lib by setting `CSPELL_GLOB_ROOT`, and cspell-lib reads it back to pick the glob root of some
config files and the folder that dictionary paths in settings passed to the API resolve against. That goes away. A
variable set in the environment changes the settings of every API caller in the process, with nothing in the call to
show why and no obvious way to opt out. `${env:NAME}` in a config file is different: whoever writes it asks for the
value.

## Phases

Each phase is one PR, and lands before the next starts.

1. **File references and the resolver, for reporters.** Reporters are the smallest case, so the shape is reviewed
   without the rest in the way. Other paths keep the old route for now.
2. **Dictionary paths.** The dictionary definition holds file references, and the dictionary loader reads the raw path
   and the error from them.
3. **Imports.** Import paths become file references. The error collector and its parameter are removed.
4. **Normalizing.** Normalizing a config file becomes a step of its own that returns the settings and their errors. The
   loader keeps the graph, the merge, and the rejection.
5. **The reader.** Reading, caching, and trust move out of the loader. This phase doesn't depend on the others.
6. **The context and `${root}` in paths.** The loader gets its context. The resolver reads environment variables, the
   working directory, and the root from it, and replaces `${root}` like the other anchors. `CSPELL_GLOB_ROOT` goes
   away. This is a feature, and it updates [Placeholders in config paths](../config-placeholders/README.md), which says
   anchors don't change.

Before phase 6, a fix stops `--root` from moving the glob root of a config file with no version. That rule was an
accident, not a step in moving away from version 0.1. Without it, `--root` and `CSPELL_ROOT` set the same root, so the
context holds one root, whatever set it.

Phases 1 to 3 remove the collector. Phases 4 and 5 finish the split. Phase 6 needs the resolver from phases 1 to 3,
but not phases 4 and 5.
