---
title: Overrides
sidebar_position: 8
sidebar_label: Overrides
---

# Configuration Resolution & Overrides

Spell checking is a two step process:

1. [**Determine which files to check.**](#step-1-determine-which-files-to-check)
1. [**Determine the settings, and check the document.**](#step-2-determine-the-settings-and-check-the-document)

## Step 1: Determine Which Files to Check

This is based on the command line together with the [configuration loaded at start up](#loading-configuration).

- If globs are given on the command line, they are used to search for matching files. (If none are given, the
  configuration's `files` setting is used as the globs instead.) The results are filtered against the
  configuration's `ignorePaths` (plus any `--exclude` globs) and against `.gitignore` (unless `--no-gitignore`
  is used).
- If `--file`, `--files`, or `--file-list` is used, those are treated as exact file names instead of globs. They
  are still filtered against `ignorePaths`/`--exclude` and `.gitignore` by default -- unless `--force-check` is
  given, which checks them anyway. (When globs are also given on the command line, `--file`/`--file-list`
  entries must additionally match one of those globs.)

See [Understanding CSpell Globs](../globs.md) for glob syntax.

A file is also skipped -- regardless of `overrides` or other settings -- if CSpell determines it to be binary,
or of a known binary / generated file type.

Files that are symbolic links, or are in a linked directory under the root, are skipped too. Glob searches don't go
through symbolic links unless `--glob-symlinks` is used or the environment variable `CSPELL_GLOB_SYMLINKS=true` is set.
To check `--file`, `--files`, or `--file-list` documents referenced by symbolic links, use `--follow-symlinks` or set
the environment variable `CSPELL_FOLLOW_SYMLINKS=true`. `--no-follow-symlinks` overrides the environment variable. A
`--file-list` file that is referenced by a symbolic link is an error unless links are followed.

## Step 2: Determine the Settings and Check the Document

Once a file has been selected, CSpell determines its settings and checks it.

### Loading Configuration

CSpell merges settings from the following sources, in order. Later sources override earlier ones for individual
settings (see [Merge Rules](#merge-rules) below for how array-like settings are combined instead of overwritten).

1. **Default Configuration** -- the settings built into `cspell` (disable with `--no-default-configuration`).
1. **The configuration loaded at start up** -- the same configuration used in Step 1. Repeat `--config <path>`
   to [specify multiple files](./index.mdx#use-multiple-configuration-files). CSpell merges those files in the
   order given. For each file, CSpell merges its imports first, then the file's own settings. Without `--config`,
   CSpell uses the single file specified by `CSPELL_CONFIG_PATH` or searches upward from the root. By default, the
   root is the current directory. Use `CSPELL_ROOT` to set the root, or override it with `--root`. Use
   `--dictionary <name>` and `--disable-dictionary <name>` to enable or disable dictionaries, and `--report <level>`
   to choose which categories of unknown words to report.
1. **The configuration nearest the document** -- found by a second, independent search that starts at the
   document's own directory and walks upward. Its settings override the configuration loaded at start up. The
   search is skipped when `--no-config-search` is used, or when the configuration loaded at start up sets
   `"noConfigSearch": true`. Setting `noConfigSearch` in the nearest configuration itself has no effect.

Where the search for the nearest configuration stops:

- With one or more `--config` paths or with `CSPELL_CONFIG_PATH`, the search stops before looking in the root
  directory set by `--root` or `CSPELL_ROOT`, or the current directory by default. The search only finds
  configuration files in folders below the root. A configuration file in the root can still be named explicitly.
- With `--stop-config-search-at <dir>`, the search stops at `<dir>`, after looking in it. With `--config`, a `<dir>`
  at or above the root takes the place of the root, so the search looks in the root and the folders above it, up to
  `<dir>`.

So the settings in a `cspell.json` next to a file, or in a folder above it, override the configuration loaded at
start up, as long as the search reaches it.

For example, take a project with these configuration files:

```text
cspell.json
cspell.custom.json
i18n/de/cspell.json
```

`cspell lint --config cspell.custom.json "**/*.md"` loads `cspell.custom.json` at start up. The configuration in
`i18n/de/cspell.json` still applies to files in `i18n/de/`. To load both root files at start up, run
`cspell lint --config cspell.json --config cspell.custom.json "**/*.md"`.

The custom configuration can also import `cspell.json`. Its own settings override those it imports.

**`cspell.custom.json`**

```json
{
  "import": ["./cspell.json"],
  "words": ["mkdirp"]
}
```

To check with `cspell.custom.json` alone, add `--no-config-search`.

### Merge Rules

Most individual settings will overwrite the settings from the previous step / file. There are a few important exceptions.

#### Array Settings are Unions

Most Array like settings are joined as a union. In most cases order is preserved.

**Examples:**

- Word lists like: `words`, `flagWords`, `ignoreWords` are the union of all the settings. The order is not preserved.
- `overrides` and `languageSettings` are accumulated in the order they were loaded to be applied later.
- `patterns`, `includeRegExpList`, and `ignoreRegExpList` are collected in order so that patterns of the same name can be replaced.
- `dictionaryDefinitions` and `dictionaries` are collected in order so that dictionaries can be replaced by other dictionaries with the same name.

### Finalizing Settings

Once the configuration is merged, CSpell finalizes the settings for the document, in order:

1. **`overrides`** -- settings from entries whose `filename` glob matches the document's path are applied. If
   the resulting `enabled` setting is `false`, the document is skipped and not spell checked.
1. **`languageSettings`** -- settings from entries whose `languageId` and/or `locale` match the document are
   applied. `--language-id` and `--locale` on the command line can force what a document is treated as for this
   matching step.
1. **In-document directives** -- comments like `cspell:ignore` or `cspell:words` in the document itself. These
   always win, and are applied last. See [In-Document Settings](./document-settings.md).

## Override Configuration Field: `overrides`

The `overrides` configuration is a useful way to force configuration on a per file basis.
The `filename` field is used to set the glob selection criteria.
When the path of the file being checked matches the glob/globs specified in `filename`, the override settings will be applied.

### Example Overrides

:::tip

**`filename`** can be a single glob or an array of globs.

:::

Example:

```javascript
"overrides": [
  {
    // Force `*.hrr` and `*.crr` files to be treated as `cpp` files:
    "filename": "**/{*.hrr,*.crr}",
    "languageId": ["cpp", "hpp"] // Set the languageId `cpp` and `hpp` overriding the defaults.
  },
  {
    // Force `*.txt` to use the Dutch dictionary (Dutch dictionary needs to be installed separately):
    "filename": "**/dutch/**/*.txt",
    "language": "nl",
  },
  {
    // Enable the `lorem-ipsum` dictionary for all test files.
    "filename": ["**/*.test.ts", "**/test/**"],
    "dictionaries": ["lorem-ipsum"]
  },
  {
    "filename": "**/images/**",
    "enabled": false // Disable spellchecking.
  }
]
```

### Globs That Match Files Only

By default, a `filename` glob also matches the files inside a folder with that name. For example, `examples.ts`
matches a file named `examples.ts`, and also every file inside a folder named `examples.ts`.

Enable `overrideGlobsMatchFilesOnly` in `features` to make each glob match only the path it names. To apply an
override to the files in a folder, end the glob with `/`.

**`cspell.config.yaml`**

```yaml
features:
  overrideGlobsMatchFilesOnly: true
overrides:
  # The files in every folder named `fixtures`.
  - filename: 'fixtures/'
    enabled: false
```

| Glob          | Disabled (default)                                                    | Enabled                         |
| ------------- | --------------------------------------------------------------------- | ------------------------------- |
| `examples.ts` | A file named `examples.ts`, and the files in a folder with that name. | A file named `examples.ts`.     |
| `/src`        | A file named `src` at the root, and the files in the `src` folder.    | A file named `src` at the root. |
| `src/**`      | The files in the `src` folder, and a file named `src`.                | The files in the `src` folder.  |
