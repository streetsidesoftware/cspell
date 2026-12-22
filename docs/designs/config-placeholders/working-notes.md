# Placeholders in config paths: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Move `${env:NAME}` out of the path resolvers (`patchFilename`, called by `FileResolver._resolveFile` and
      `resolveRelativeTo` in `packages/cspell-lib/src/lib/util/resolveFile.ts`) into the code that resolves each path
      while a config file is read: the import loop, `normalizeReporters`, and the internal dictionary definition,
      reached from `normalizeDictionaryDefs`.
- [x] Replace `${env:NAME}` only in config files with a `file:` URL.
- [x] Skip substitution in a path written as a URL, using the test import resolution already uses (`isUrlLike`).
- [x] Make `${env:` in a path that gets no substitution an error, without parsing or reading the path: reject the
      config file, or fail a dictionary from settings passed straight to the API.
- [x] Reject the config file when a substitution fails (`configErrorToRawSettings`), with an error for every path
      that failed.
- [x] Fail the substitution when it produces a URL, unless one variable starts the path and no other `${` appears in
      the path or the value.
- [x] Keep the written path for the import and reporter "not found" messages.
- [x] Check a substituted dictionary path that names a local file when the config file is read, and reject the config
      file if the file doesn't exist. Check an import that a variable makes a `file:` URL when it's resolved, like an
      import found by name.
- [x] Apply the output rule to errors, and to dictionary locations in `cspell dictionaries` and `cspell trace`. A
      dictionary definition keeps its raw path when it can't be used or a substitution makes it a URL that isn't a
      local file: a dictionary that fails to load is named by it. An import's read error names a remote import by its
      raw name. `cspell dictionaries` gets each path from a new cspell-lib function, `getDictionaryDefinitionInfo`.
- [x] Show a dictionary's location in a listing by its local path, or by a URL without its user name, password, query
      or fragment. cspell-lib sends `displayPath` and `dictDisplaySource` as a URL or as text; the cspell formatter
      only formats them.
- [x] Check a found file without its query or fragment: `cleanUrl` from `@cspell/url`. Resolving already removes `..`
      segments.
- [x] Remove `${env:NAME}` from names handed over directly (`readConfigFile`, `readSettings`, `loadConfig`, the exported
      `resolveFile`) and from settings converted by `_toInternalSettings`.
- [x] Update the doc comments in `resolveFile.ts` that say `${env:NAME}` is replaced.
- [x] Let a run disable the substitution (`envSubstitution` in the config loader context, `--no-env-substitution`), and
      never substitute in a loader that isn't trusted. A path that isn't replaced is not found, is never looked up, and
      the lint cache records it like a missing file, in `DiskCache`.
- [x] Tests.
- [x] PR body.

## Open questions

None.

## Notes

### Anchors

- Path resolvers: a leading `~`, `${cwd}` and `${userHome}`. Neither kind fits `${pathSeparator}`, which stays with
  them.
- `cache.cacheLocation` and `gitignoreRoot`: their own `${cwd}` and `~` (`normalizeRawSettings.ts`).
- `globRoot` and globs: `${cwd}` and `${root}`, through cspell-glob.

### Environment variables

- `${env:NAME}` was added in cspell#5078, next to the resolver's existing `~` handling.
- Order: variables are replaced before anchors resolve, so `${env:DIR}/words.txt` with `DIR=~/dicts` resolves the `~`.
  Before, it didn't.
- A variable set to an empty string is replaced with nothing. A `${name}` that cspell doesn't know stays as text.
- In the URL rule, any other `${`, in the path or in the variable's value, rejects the path, whether cspell replaces it
  or not. A literal `${` in a URL can be percent-encoded.
- Deno: read a variable only when `Deno.permissions.querySync` says `granted`. Otherwise the reason is "no access".
- A placeholder that can't be replaced has one of two issues: not set, or no access.
- A path that can't be used for another reason has one of these:
  - `environment variables are not allowed in a path written as a URL`;
  - `environment variables are only allowed in a local config file`;
  - `placeholders are not allowed inside a URL`;
  - `not a valid URL`;
  - `not found`.
- A changed path is checked against the config file's URL in the same step, so "not a valid URL" is found there.
- A dictionary's raw `path` and `btrie` are each joined with the raw legacy `file` field, without normalizing, then
  replaced as one path. The URL rules apply to the joined path, and a `..` after a placeholder can't remove it.
- The failures of one config file are collected while it's read, and reject it as one `ConfigurationLoaderPathError`,
  under `ConfigurationLoaderError`. It holds the config file and the failure for each path. `extractImportErrors`
  returns it as the config file's error.
- Each failure is a `FilePathError` with the raw path and a reason. A path whose placeholders couldn't be replaced is a
  `PlaceholderSubstitutionError`, which holds each of those placeholders once, with its issue. None holds a value.
- The message is a matrix of paths and placeholders, in up to three lists:
  - the paths with a placeholder that couldn't be replaced;
  - each of those placeholders once, with its issue;
  - the paths that can't be used for another reason, each with its reason.

  A path is listed once, and so is a placeholder. A list with no entries is left out, with its heading. Each path
  heading names the config file.

- The local files that substituted dictionary paths name are recorded while the definitions are made, and checked once
  after the dictionary definitions and overrides are normalized, before the reporters. A missing one adds its raw
  path with the reason `not found`.
- Once the config file is read, a local file from a substitution exists, so output needs no disk check: a local file is
  shown as it resolves, a URL without its user name, password, query or fragment, and a raw path as it is.
- For a word in a config file's inline lists, `cspell trace` shows where that config file was read from: the resolved
  location, not the import's raw path.
- In-memory config files go through the same loader:
  - settings with `import` given to `spellCheckDocument` or `DocumentValidator` (`resolveSettingsImports`);
  - an `ICSpellConfigFile` given to `traceWords` or `suggestionsForWord`;
  - the VS Code extension (`createCSpellConfigFile` and `mergeConfigFileWithImports`);
  - the eslint plugin's `configFile`, which becomes an `import`.
- Settings without `import` go through `_toInternalSettings`. A dictionary path with `${env:NAME}` there fails to load
  without being read, and is reported with the other dictionary errors by its raw path. The definition records the
  error when it's made, and the loader turns it into a failed dictionary with that error as its cause.
- A path written as a URL: `isUrlLike` (`/^(\w[\w-]{1,63}:\/|data:|stdin:)/i`), so `file:` URLs count. Imports
  already skip these (`resolveFilename`); dictionary and reporter paths written as URLs had their variables replaced
  before.
- A config file loaded from a URL: the same test as Plug'n'Play setup, which skips config files that aren't `file:`
  (`setupPnp`).
- While the substitution is enabled, a path in a config file that can't get it but has `${env:` in it rejects the config
  file before it's parsed as a URL. While it's disabled, the path is not found, and isn't parsed either.
- A dictionary's raw path is chosen with the file it's loaded from, in the dictionary loader. A dictionary that loads
  keeps its resolved source. One that fails to load gets the raw path as its source and in its error.
- cspell-lib decides what to show: `displayPath` from `getDictionaryDefinitionInfo`, and `dictDisplaySource` in a trace
  result. Each is a URL or text, so the formatter never guesses which it got:
  - a URL is a location, cleaned of its user name, password, query and fragment;
  - text is shown as it is: a raw path, which holds `${env:`, or the source of a dictionary without a file.
- A trace takes the URL from the dictionary itself (`url`, from cspell#9823). The dictionary loader hands the
  dictionary factories a URL for a file, and the config file's URL for an inline dictionary.
- The cspell formatter makes a URL relative to `cwd` only when it has the same protocol and host. A local file is
  shown by its path. A file URL that isn't a valid path is shown by its href.
- `cleanUrl` is in `@cspell/url`, so other packages use it instead of copying it.
- An import that can't be resolved is already reported as a config error ("Failed to resolve configuration file"). The
  change adds the reason. Common uses: `${env:XDG_CONFIG_HOME}/vscode/cspell.config.json` as an import, and a single
  leading variable in an import path.
- Pieces to carry over from cspell#9817 (branch `claude/placeholder-rewrite-1737d5`): `canReadEnv` in `util/env.ts`, the
  all-or-nothing substitution and its reasons, and the config rejection tests.
