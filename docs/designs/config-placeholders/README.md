# Placeholders in config paths

## What

Change where cspell replaces `${env:NAME}`, what happens when it can't, and how the output shows substituted paths and
the locations of dictionaries. Also add a way to disable the substitution. Anchors, such as `~` and `${cwd}`, don't
change.

## Why

A config file can contain paths with placeholders in them. CSpell replaces `${env:NAME}` with the value of an
environment variable, so one config works on machines and in CI runs that keep a file in different places. Anchors such
as `~` and `${cwd}` say where a path starts.

Today cspell replaces placeholders while it resolves a path. That goes wrong for people who use environment variables in
their config:

- A variable that isn't set stays in the path as text. CSpell looks for a file with `${env:NAME}` in its name, and
  reports a missing dictionary or import under that name. For a reporter, it stops with a stack trace.
- A substitution that leaves a path that isn't a valid URL stops cspell with a stack trace.

A mistake in a path should be reported as a config error that names the path as the user wrote it. It should never
stop cspell.

## Overview

Placeholders come in two kinds, and each is handled where it belongs:

- **Anchors:** `~`, `${userHome}`, `${cwd}` and `${root}`. They say where a path or glob starts, which is part of
  resolving it. They always have a value. This design doesn't change them.
- **Environment variables:** `${env:NAME}`, replaced with the variable's value. The substitution can fail. The rest
  of this design is about them.

Resolving a path written in a config file takes two steps:

1. Replace its placeholders. Every substitution problem is found here.
2. Resolve the path against the file system. The file must exist.

This change isn't breaking: the placeholder `${env:NAME}` isn't documented, so few configs should notice. Some that
worked before are now rejected:

- a URL from a variable with another placeholder after it, such as `${env:BASE}/${env:OTHER}/words.txt`;
- a path written as a URL with a variable in it, such as `https://host/${env:X}/words.txt`;
- a path with a variable in a config file loaded from a URL.

A URL that needs a variable can take it whole from one variable at the start of the path. Names handed to cspell
directly, and settings passed straight to the API without an `import`, no longer get substitution: a dictionary path
with a variable in such settings now fails to load. The shell or the calling code can do the substitution there.

No user docs change: documenting `${env:NAME}` is a decision of its own.

## Where `${env:NAME}` is replaced

`${env:NAME}` is replaced when a local config file is read, in the paths written in it: `import`, `reporters`, and a
dictionary's `path` and `btrie`. Substitution is part of reading a config file, not of resolving a path.

Names handed to cspell directly get no `${env:NAME}` substitution:

- a config file specified with `--config`, `CSPELL_CONFIG_PATH` or `CSPELL_DEFAULT_CONFIG_PATH`;
- a config file specified in an API call;
- settings passed straight to the API, unless they're read as a config file, as settings with `import` are.

The shell or the code that hands over a name can already do the substitution.

A URL gets no `${env:NAME}` substitution. That covers a config file loaded from a URL and a path written as a URL in a
local config file, `file:` URLs included.

In a config file, a path that gets no substitution can't hold `${env:NAME}`: the config file is rejected. A dictionary
path with `${env:NAME}` in settings passed straight to the API fails to load. CSpell never reads such a path.

A variable can supply a URL, as in `${env:BASE}/words.txt` with `BASE` holding a URL. That variable must start the path,
and no other `${` can appear in the path or in the variable's value. A later version may allow more.

## Disabling the substitution

The substitution of `${env:NAME}` is enabled by default. A run can disable it, with `--no-env-substitution` or through
the API, and it's always disabled when the config loader isn't trusted. Anchors are replaced either way.

While it's disabled, no variable can be read, so a path with `${env:NAME}` in it fails like any other substitution.

## When a substitution fails

If a substitution in a path fails, none of the path's placeholders is replaced, and the config file is rejected, as if
it couldn't be read. A substitution fails when:

- the variable isn't set;
- the substitution is disabled;
- cspell isn't allowed to read the variable, in Deno;
- the substituted path isn't a valid URL;
- the substituted path is a URL, and the variable that supplies it doesn't start the path, or another `${` appears
  in the path or in the value.

A partly substituted path names a file the user never meant, so cspell never looks it up. Rejecting the config file
reports the mistake like any other config error, in every command, and nothing stops with a stack trace.

Each path that fails is reported, not only the first, in one error for the config file. Each path is listed once by
its raw path, and each placeholder that can't be replaced is listed once with its reason, however many paths use it.

A substituted dictionary path that names a local file that doesn't exist also rejects the config file, and its error
names the raw path. Someone writing a config wants to know it works, but may not try every dictionary, so a broken one
would show up much later. That matters most with a variable, because where the path leads depends on each user's
environment. An import that names a missing local file is reported like any import that isn't found, by its raw path.

## Paths in output

Wherever cspell shows a path with a substitution, in an error, a listing or any other output, it shows the local file
the path resolves to, if that file exists. A substitution error always names the raw path.

A listing, such as `cspell dictionaries` or `cspell trace`, shows each dictionary's location:

- a local file by its path;
- a URL without its user name, password, query or fragment, whether it was written in the config file or came from a
  substitution;
- a path that can't be used, or a substituted URL that fails to load, by its raw path.

A config file loaded through a substitution is named by where it was loaded from, and so are the paths resolved
relative to it.

Dictionaries are still opened only when they're used. A dictionary path without a substitution isn't checked when the
config file is read: that would add file access for every dictionary in every config, and network access for remote
ones, for dictionaries that may never be used. A substituted path that names a local file is checked then, as described
above. Such paths are rare, and the check is one file lookup. A remote one isn't checked: a listing shows its URL
without loading it.
