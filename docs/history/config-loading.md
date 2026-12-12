# Config loading: history

How config loading got its current shape. Each entry says what changed, the need behind it, and what kind of change it
was:

- **Deliberate:** a choice made for its own sake.
- **Fitted:** a way to meet a new need inside the shape that was there.
- **Accident:** a side effect nobody chose.

Where the PR and the code don't record a reason, the entry says so.

Entries are added, not rewritten. A name in an entry describes the code as it was then. The code is the source of truth
for how it works now.

## 2021-02: Globs are relative to the config file

Deliberate. Globs in a config file became relative to the config file's folder, so they mean the same thing wherever
cspell runs (cspell#921, cspell#946). A config with version 0.1 keeps the old root, the current working directory. The
PR says: "Original behavior is preserved for config files with `version` set to `0.1`."

## 2021-02: `--root` reaches cspell-lib through `CSPELL_GLOB_ROOT`

Fitted. In the same change (cspell#946), `cspell lint` started setting the `CSPELL_GLOB_ROOT` environment variable from
`--root`, and cspell-lib read it as the default glob root. The CLI knew the root, and had no other way to hand it to the
library.

From 2022-01, cspell-lib also used the variable as the base of dictionary paths in settings passed to the API without
a source (cspell#2310).

## 2021-02: A root moves the glob root of a config with no version

Accident. Also in cspell#946, a config with no `version` took `CSPELL_GLOB_ROOT` as its glob root whenever the variable
was set. The PR mentions only version 0.1. In 2026-12 the maintainer confirmed it was an accident, not a step in moving
away from version 0.1.

It changes a result only when the config's own folder isn't the root. cspell-action always passes a root, so it applies
to every action run.

## 2021-03: A guess at the glob root, reverted

Fitted, then reverted. A commit tried to "support the 'assumed' behavior": when the config's folder and the default root
were nested, it used the config's folder (d1a7fa7875). It was reverted four days later after a report (cspell#1040).

## 2021-04: A config in `.vscode` with no version uses the working directory

Fitted. A fix for a report that matched files changed between 5.3.1 and 5.3.2 (cspell#1114, cspell#1116):

- A config in `.vscode` takes the folder above as its folder.
- A config in `.vscode` with no `version` takes the working directory as its glob root, or `CSPELL_GLOB_ROOT` when it's
  set.

In 2026-12 the maintainer called the second rule the least predictable of all. The same config gives one result from the
repo root and another from each workspace folder.

## 2022-09: The shared config loader

Deliberate. Module-level state moved into a `ConfigLoader` class, and the module functions share one instance
(cspell#3534, cspell#3535). The loader's API was exposed in 2023-12 (cspell#5032).

The reason, in the maintainer's words: "As cspell evolved from a simple library with a set of functions, it needed ways
to handle the complexity. The loading settings responsibility moved from the caller to the library. Most callers do not
want to know the details on how to load and resolve a config file. The actual spell checking only uses the flattened
values."

## 2023-03: A config in `.config` uses the folder above

Deliberate. A config in `.config` takes the folder above as its glob root, as one in `.vscode` does (cspell#4291).
The PR doesn't record why.

## 2023-12: Trust is a setter on the shared loader

Fitted. Untrusted mode added `setIsTrusted` to the config loader, to support workspace trust in VS Code
(cspell#5127). The extension calls it on the shared loader, so trust is set once for every caller in the process.

## 2023-12: `${env:NAME}` in paths

Deliberate. Config paths can use `${env:NAME}` (cspell#5078).

## 2026-12: A failed `${env:NAME}` rejects the config file

Fitted. When a substitution fails, the config file is rejected (cspell#9819). The design is
[Placeholders in config paths](../designs/config-placeholders/README.md). To report the failure, a collector of errors
is passed down through normalizing, and the raw path travels beside the resolved one. Normalizing had no place to carry
a failed path.

## 2026-12: `${root}` in globs and `CSPELL_ROOT`

Deliberate. Globs can use `${root}`, and the `CSPELL_ROOT` environment variable sets the root (cspell#9791). Only
`--root` sets `CSPELL_GLOB_ROOT`, so `CSPELL_ROOT` doesn't move any glob root. The PR doesn't record why.

## 2026-12: A config file that fails to load is reported

Fitted. A config file that fails to load is reported instead of crashing (cspell#9832). A catch-all in the loader turns
the failure into a rejected config file. It's a stopgap until each error is collected where it happens.
