---
layout: default
title: Globs
categories: docs
# parent: Docs
nav_order: 4
---

# Globs

CSpell uses globs to decide which files to check and which settings apply to a file. The same glob can match
different files depending on where it is used.

## Where Globs Are Used

| Where                                 | Matching   | Used to                                 |
| ------------------------------------- | ---------- | --------------------------------------- |
| Globs on the command line and `files` | **strict** | Search for the files to check.          |
| `ignorePaths` and `--exclude`         | **loose**  | Skip files.                             |
| `overrides[].filename`                | **loose**  | Apply settings to the files that match. |

- **Strict** matching matches only what the glob says. `*` and `**` do not match names that start with `.`.
- **Loose** matching works like a `.gitignore` file. A glob can also match at any depth and match the contents of a
  folder, and `*` and `**` match names that start with `.`.

## Glob Syntax

- `*` matches any part of a file or folder name.
- `**` matches any number of folders, including none.
- `?` matches one character.
- `{md,txt}` matches any one of the comma-separated choices.
- `[abc]` matches one of the characters.
- `!(README.md|CONTRIBUTING.md)` matches any name except the ones listed.
- A leading `!` negates a glob. What it does depends on the setting: see [Negative Globs](#negative-globs).

Write globs with `/` between folder names, also on Windows.

## The Example Folder

The examples on this page assume the current folder holds these files:

```text
README.md
.prettierrc
.github/CONTRIBUTING.md
.github/workflows/ci.yml
docs/getting-started.md
fixtures/sample.md
node_modules/lodash/README.md
packages/app/.eslintrc.json
packages/app/fixtures/broken.md
packages/app/node_modules/react/README.md
```

## What a Glob Is Relative To

A glob is relative to a folder. Usually that is the current working directory, or the folder of the configuration file
where the glob is defined.

- Globs on the command line and `--exclude` globs are relative to the root folder: the folder specified with `--root`,
  or the folder in the `CSPELL_ROOT` environment variable, or else the current folder. `--root` overrides `CSPELL_ROOT`.
- A glob in a configuration file is relative to that file's `globRoot`. Usually, `globRoot` is the folder that holds
  the configuration file.
- A glob that starts with `/` is tied to that folder. In `ignorePaths`, `/fixtures` matches `fixtures/sample.md` but not
  `packages/app/fixtures/broken.md`.
- A glob that starts with `**/` is tested against the file's full path, so folders above that folder count. See
  [A Project Inside a `node_modules` Folder](#a-project-inside-a-node_modules-folder).

### `${root}`

`${root}` stands for the root folder: the folder specified with `--root` or `CSPELL_ROOT`, or else the current folder.
Use it when the globs in a configuration file should follow the folder being checked, not the configuration file.

- Set `globRoot` to `${root}` to make the globs in a configuration file relative to the root folder.
- Start a glob with `${root}` to make that one glob relative to the root folder: `${root}/dist/**`.

This helps most in a configuration file kept outside the folder it checks, such as one shared by several projects.

**`shared/cspell.json`**

```json
{
  "version": "0.2",
  "globRoot": "${root}",
  "ignorePaths": ["/dist/**", "vendor"]
}
```

Running `cspell --root project --config shared/cspell.json "**"` ignores `project/dist` and the `vendor` folders in
`project`. Without `globRoot`, both globs are relative to `shared/`, and ignore nothing in `project`.

### `${cwd}`

`${cwd}` stands for the current folder, even when `--root` or `CSPELL_ROOT` specifies another root folder. Use `${root}`
unless the globs must follow where `cspell` runs.

- Set `globRoot` to `${cwd}` to make the globs in a configuration file relative to where `cspell` runs.
- Start a glob with `${cwd}` to make that one glob relative to the current folder: `${cwd}/docs`.

**`cspell.json`**

```json
{
  "globRoot": "${cwd}",
  "ignorePaths": ["/docs"]
}
```

With this file in `project/`, running `cspell "**"` from `project/` ignores `project/docs`. Running it from
`project/packages/app/` ignores `project/packages/app/docs` instead.

### Configuration Files Next to the Documents

For each file it checks, CSpell also loads the configuration file nearest that file. Its `ignorePaths` and
`overrides` apply to that file, relative to that configuration file's own `globRoot`. A `packages/app/cspell.json` with
`"ignorePaths": ["/drafts"]` skips the files in `packages/app/drafts`.

## Strict Matching: the Command Line and `files`

The globs on the command line select the files to check: `cspell "**/*.md"`. When there are none, CSpell uses `files`
from the configuration. A glob in `files` matches the same files as on the command line, except where noted.

- `cspell "*.md"` checks only the Markdown files in the current folder, here `README.md`.
- `cspell "**/*.md"` checks Markdown files at any depth, except names that start with `.` and files inside folders
  that start with `.`.
- `cspell docs` checks all files in the `docs` folder. This works for any existing folder, such as `docs/api`.
- `cspell .` checks all files.
- On the command line, a glob that starts with `/` is an absolute path. It must point inside the current folder. In
  `files`, a leading `/` ties the glob to [the folder it is relative to](#what-a-glob-is-relative-to).
- A glob can start with `../` to check a folder next to the current folder: `cspell "../shared/**/*.md"`. Other uses
  of `..` in a glob aren't supported.
- A glob that starts with `!` skips the files it matches, using [loose matching](#what-loose-matching-adds).
  `cspell "**/*.md" "!fixtures"` skips both `fixtures/sample.md` and `packages/app/fixtures/broken.md`. So does
  `["**/*.md", "!fixtures"]` in `files`.

### Dot Files and Folders

By default, `*` and `**` do not match names that start with `.`, such as `.github` or `.prettierrc`.

- Use `--dot` on the command line, or `"enableGlobDot": true` in the configuration, to include them.
- A glob that names the dot explicitly matches without `--dot`: `cspell "**/.*"` checks `.prettierrc` and
  `packages/app/.eslintrc.json`.
- Without `--dot`, the search does not enter folders that start with `.`. A glob that starts with the folder's name
  still works: `cspell ".github/**"` checks the files in `.github`, but `cspell "**/.github/**"` checks nothing.

`--dot` and `enableGlobDot` only change strict matching. Loose matching always matches dot files.

## Loose Matching: `ignorePaths`, `--exclude`, and Overrides

`ignorePaths`, `--exclude`, and `overrides[].filename` use loose matching.

### What Loose Matching Adds

| Glob                 | Examples                            | Matches                                                                                |
| -------------------- | ----------------------------------- | -------------------------------------------------------------------------------------- |
| No `/`               | `node_modules`, `*.md`              | The name at any depth, and everything inside a folder with that name.                  |
| A `/` before the end | `/src`, `lib/src`, `**/docs`        | The path, and everything inside a folder with that path.                               |
| Ends with `/`        | `docs/`, `/src/`, `lib/src/`        | Only the contents of the folder. A single name, such as `docs/`, matches at any depth. |
| Ends with `**`       | `node_modules/**`, `**/fixtures/**` | As written.                                                                            |

In overrides, these extra matches can be disabled with
[`overrideGlobsMatchFilesOnly`](./Configuration/overrides.md#globs-that-match-files-only). With it enabled,
`examples.ts` matches only a file named `examples.ts`, not the files inside a folder with that name.

## What Each Glob Matches

The files each glob matches in [the example folder](#the-example-folder), without `--dot`. The `ignorePaths` column
also applies to `overrides[].filename`.

| Glob                 | Command line and `files`                                                                  | `ignorePaths` and overrides                                                  |
| -------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `*.md`               | `README.md`                                                                               | All `.md` files                                                              |
| `**/*.md`            | All `.md` files except `.github/CONTRIBUTING.md`                                          | All `.md` files                                                              |
| `docs`               | `docs/getting-started.md`                                                                 | `docs/getting-started.md`                                                    |
| `fixtures`           | `fixtures/sample.md`                                                                      | `fixtures/sample.md`, `packages/app/fixtures/broken.md`                      |
| `/fixtures`          | Nothing                                                                                   | `fixtures/sample.md`                                                         |
| `fixtures/`          | `fixtures/sample.md`                                                                      | `fixtures/sample.md`, `packages/app/fixtures/broken.md`                      |
| `fixtures/**`        | `fixtures/sample.md`                                                                      | `fixtures/sample.md`                                                         |
| `**/fixtures/**`     | `fixtures/sample.md`, `packages/app/fixtures/broken.md`                                   | `fixtures/sample.md`, `packages/app/fixtures/broken.md`                      |
| `node_modules`       | `node_modules/lodash/README.md`                                                           | `node_modules/lodash/README.md`, `packages/app/node_modules/react/README.md` |
| `node_modules/`      | `node_modules/lodash/README.md`                                                           | `node_modules/lodash/README.md`, `packages/app/node_modules/react/README.md` |
| `node_modules/**`    | `node_modules/lodash/README.md`                                                           | `node_modules/lodash/README.md`                                              |
| `**/node_modules/**` | `node_modules/lodash/README.md`, `packages/app/node_modules/react/README.md`              | `node_modules/lodash/README.md`, `packages/app/node_modules/react/README.md` |
| `.github`            | The files in `.github`                                                                    | The files in `.github`                                                       |
| `.github/`           | The files in `.github`                                                                    | The files in `.github`                                                       |
| `.github/**`         | The files in `.github`                                                                    | The files in `.github`                                                       |
| `**/.github`         | Nothing                                                                                   | The files in `.github`                                                       |
| `**/.github/**`      | Nothing                                                                                   | The files in `.github`                                                       |
| `**/.github/*`       | Nothing                                                                                   | The files in `.github`                                                       |
| `**`                 | All files except `.prettierrc`, `packages/app/.eslintrc.json`, and the files in `.github` | All files                                                                    |

## Negative Globs

A glob that starts with `!` behaves differently in each setting.

- On the command line and in `files`, it skips the files it matches: `cspell "**/*.md" "!fixtures"`. See
  [Strict Matching](#strict-matching-the-command-line-and-files).
- In `ignorePaths` and `--exclude`, it is not used. CSpell warns, for example
  `Negative glob exclusions are not supported: !docs/getting-started.md`, and applies the other globs.
- In `overrides[].filename`, it removes files from the match. When several globs match a file, the last one wins:
  `["**/*.md", "!docs/**"]` matches every Markdown file outside `docs`.

## How CSpell Selects the Files to Check

### Resolving the Configuration

CSpell first resolves the configuration: the configuration file it starts with, the files it imports, and the
command-line options. [Loading Configuration](./Configuration/overrides.md#loading-configuration) explains where the
configuration file comes from.

### Finding Files

The resolved configuration is used to find files.

- The globs come from the command line, or from `files` when there are none.
- Files and folders that match `ignorePaths` or `--exclude` are skipped. CSpell does not look inside a skipped
  folder, so a glob that names a file inside one finds nothing.

### Checking Each File

Before checking a file, CSpell loads the configuration file nearest it: the first one found in the file's folder or
the folders above it. Its `ignorePaths` can still skip the file, and so can an override that sets `"enabled": false`.
The `--no-config-search` flag disables this search. With `--config`, the search stops before the current folder (or the
folder specified with `--root`), and `--stop-config-search-at` sets where it stops. See
[Loading Configuration](./Configuration/overrides.md#loading-configuration) for the details.

Files specified with `--file`, `--files`, or `--file-list` are not searched for, but they are filtered like the files
CSpell finds. Use `--force-check` to check them anyway.

## Recipes

### Ignore `node_modules`

**`cspell.json`**

```json
{
  "ignorePaths": ["node_modules/"]
}
```

This skips the contents of every `node_modules` folder under the current folder.

### A Project Inside a `node_modules` Folder

A glob that starts with `**/` is tested against the full path. When the current folder is itself inside a
`node_modules` folder, for example when checking an installed package, `**/node_modules/**` matches every file:

```text
$ cd node_modules/my-package
$ cspell "**"            # with "ignorePaths": ["**/node_modules/**"]
No files found to check.
```

These globs skip only `node_modules` folders under the current folder, and keep the files in
`node_modules/my-package`:

- `node_modules/`
- `node_modules`
- `/**/node_modules/**`
- `${cwd}/**/node_modules/**`
