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
cspell runs ([#921], [#946]). A config with version 0.1 keeps the old root: the `--root` folder, or else the
current working directory. The PR says: "Original behavior is preserved for config files with `version` set to `0.1`."

## 2021-02: `--root` reaches cspell-lib through `CSPELL_GLOB_ROOT`

Fitted. In the same change ([#946]), `cspell lint` started setting the `CSPELL_GLOB_ROOT` environment variable from
`--root`, and cspell-lib read it as the default glob root. The CLI knew the root, and had no other way to hand it to the
library.

From 2022-01, cspell-lib also used the variable as the base of dictionary paths in settings passed to the API without
a source ([#2310]).

## 2021-02: A root moves the glob root of a config with no version

Accident. Also in [#946], a config with no `version` took `CSPELL_GLOB_ROOT` as its glob root whenever the variable
was set. That's the same root a config with version 0.1 gets. The PR mentions only version 0.1. In 2026-12 the
maintainer confirmed it was an accident, not a step in moving away from version 0.1.

It changes a result only when the config's own folder isn't the root. As of 2026-12, cspell-action always passes a root,
so the rule is in effect on every action run.

## 2021-03: A guess at the glob root, reverted

Fitted, then reverted. A commit tried to "support the 'assumed' behavior": when the config's folder and the default root
were nested, it used the config's folder ([d1a7fa7875]). It was reverted four days later after a report ([#1040]).

## 2021-04: A config in `.vscode` with no version uses the working directory

Fitted. A fix for a report that matched files changed between 5.3.1 and 5.3.2 ([#1114], [#1116]):

- A config in `.vscode` takes the folder above as its folder.
- A config in `.vscode` with no `version` takes the working directory as its glob root, or `CSPELL_GLOB_ROOT` when it's
  set.

In 2026-12 the maintainer called the second rule the least predictable of all. The same config gives one result from the
repo root and another from each workspace folder.

## 2022-09: The shared config loader

Deliberate. Module-level state moved into a `ConfigLoader` class, and the module functions share one instance
([#3534], [#3535]). The loader's API was exposed in 2023-12 ([#5032]).

The reason, as the maintainer explained it in 2026-12: "As cspell evolved from a simple library with a set of functions,
it needed ways to handle the complexity. The loading settings responsibility moved from the caller to the library. Most
callers do not want to know the details on how to load and resolve a config file. The actual spell checking only uses
the flattened values."

## 2023-03: A config in `.config` uses the folder above

Deliberate. A config in `.config` takes the folder above as its folder, as one in `.vscode` does ([#4291]). The
`.vscode` rule for a config with no version doesn't apply to it. The PR doesn't record why.

## 2023-12: A relative `globRoot` in `.config` or `.vscode` resolves one folder higher

Accident. URL support for glob roots ([#5054]) built the folder above a config in `.config` or `.vscode` without a
trailing slash. A relative `globRoot` then resolved against the folder above that one: for `/repo/.config/cspell.json`,
`"globRoot": "."` gave `/`. Until then, it resolved from the folder above: since 2021-04 in `.vscode` ([#1116]), and
since 2023-03 in `.config` ([#4291]).

## 2023-12: `${env:NAME}` in paths

Deliberate. Config paths can use `${env:NAME}` ([#5078]). The need came from [#924]: a GitHub Action wanted
each repository to add its own dictionary, at a path that changes from run to run.

## 2023-12: Trust is a setter on the shared loader

Fitted. Untrusted mode added `setIsTrusted` to the config loader, to support workspace trust in VS Code
([#5127]). The extension calls it on the shared loader, so trust is set once for every caller in the process.

## 2026-12: A failed `${env:NAME}` rejects the config file

Fitted. When a substitution fails, the config file is rejected ([#9819]). The design is
[Placeholders in config paths](../designs/config-placeholders/README.md). To report the failure, a collector of errors
is passed down through normalizing, and the raw path travels beside the resolved one.

## 2026-12: `${root}` in globs and `CSPELL_ROOT`

Deliberate. Globs can use `${root}`, `globRoot` can be `${root}`, and the `CSPELL_ROOT` environment variable sets the
root when `--root` isn't specified ([#9791]). The need, from the PR: a config file kept outside the folder it checks can
point at the top of that folder.

Only `--root` sets `CSPELL_GLOB_ROOT`. So `CSPELL_ROOT` doesn't change the fallback glob root of a config with no
version, with version 0.1, or in `.vscode`. The PR doesn't record why `CSPELL_ROOT` stays out of `CSPELL_GLOB_ROOT`.

## 2026-12: A config file that fails to load is reported

Fitted. A config file that fails to load is reported instead of crashing ([#9832]). A catch-all in the loader turns
the failure into a rejected config file. The config loader design ([#9833], 2026-12) keeps it as the backstop, so
users never see a stack trace, and records each error where it happens.

## 2026-12: A config in `.vscode` with no version uses the folder above

Deliberate. A config in `.vscode` takes the folder above as its glob root, as one in `.config` does ([#9838]). That
ends the 2021-04 rule that sent a `.vscode` config with no `version` to the working directory. While `CSPELL_GLOB_ROOT`
is set, a config with no version still takes the root, so a run with `--root` gives the same result as before.

## 2026-12: `--root` works as if cspell ran from that folder

Deliberate. The maintainer set the goal for `--root`: `cspell --root <folder>` works as if cspell ran from `<folder>`.
The `--root` flag runs cspell against another location without changing the current directory. Paths typed on the
command line to control the run, such as `--config` and `--file-list`, stay relative to the current directory. The goal
was first stated in 2026-11, and the config loader design records it ([#9833]). The 2021-02 rule where a root moves the
glob root of a config with no version breaks the goal.

## 2026-12: A relative `globRoot` resolves from the config file's folder

Deliberate. A relative `globRoot` in a config in `.config` or `.vscode` resolves from the folder that holds the config
file, as the documentation always said ([#9840]). The folder above is only the default glob root. The maintainer's
reason: the code was badly broken for this case, so it follows the documentation.

## 2026-12: The root reaches cspell-lib through the config loader

Deliberate. The `cspell lint` command gives the root to the config loader at the start of each run, instead of setting
`CSPELL_GLOB_ROOT` ([#9842]). The need, from the PR: the environment variable changed the settings of every caller in
the process. This ends the 2021-02 handoff through `CSPELL_GLOB_ROOT`, and cspell no longer reads the variable. A
dictionary path in settings passed to the API without a source, which used the variable as its base from 2022-01
([#2310]), now resolves against the working directory.

The `CSPELL_ROOT` variable now sets the glob root the same way as `--root`. A config with version 0.1 and no `globRoot`
takes the root when one is given, else the working directory. The 2021-02 rule where a root moves the glob root of a
config with no version stays for now, behind a switch in the config loader that is enabled by default, and `cspell lint`
always enables it. The config loader design ([#9833]) disables it by default in v11.

[#921]: https://github.com/streetsidesoftware/cspell/issues/921
[#924]: https://github.com/streetsidesoftware/cspell/issues/924
[#946]: https://github.com/streetsidesoftware/cspell/issues/946
[#1040]: https://github.com/streetsidesoftware/cspell/issues/1040
[#1114]: https://github.com/streetsidesoftware/cspell/issues/1114
[#1116]: https://github.com/streetsidesoftware/cspell/issues/1116
[#2310]: https://github.com/streetsidesoftware/cspell/issues/2310
[#3534]: https://github.com/streetsidesoftware/cspell/issues/3534
[#3535]: https://github.com/streetsidesoftware/cspell/issues/3535
[#4291]: https://github.com/streetsidesoftware/cspell/issues/4291
[#5032]: https://github.com/streetsidesoftware/cspell/issues/5032
[#5054]: https://github.com/streetsidesoftware/cspell/issues/5054
[#5078]: https://github.com/streetsidesoftware/cspell/issues/5078
[#5127]: https://github.com/streetsidesoftware/cspell/issues/5127
[#9791]: https://github.com/streetsidesoftware/cspell/issues/9791
[#9819]: https://github.com/streetsidesoftware/cspell/issues/9819
[#9832]: https://github.com/streetsidesoftware/cspell/issues/9832
[#9833]: https://github.com/streetsidesoftware/cspell/issues/9833
[#9838]: https://github.com/streetsidesoftware/cspell/issues/9838
[#9840]: https://github.com/streetsidesoftware/cspell/issues/9840
[#9842]: https://github.com/streetsidesoftware/cspell/issues/9842
[d1a7fa7875]: https://github.com/streetsidesoftware/cspell/commit/d1a7fa78759257d692598bf712254201ed0dd126
