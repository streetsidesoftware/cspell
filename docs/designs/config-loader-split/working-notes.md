# Config loader split: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the work is finished. The code is the
source of truth.

## To do

### The config loader context: whichever of step 2 and phase 6 lands first

- [x] Add the config loader context type (the shape being explored is in Notes). It holds what the step that creates it
      needs. The other step adds its own fields.
- [x] `setContext` on the shared loader sets the global config loader context and clears every cache that depends on it.
- [x] Until it's set, the global config loader context has no root, the switch enabled, and the environment variables
      and working directory of the process.
- [x] `createConfigLoader` takes a context, for a caller that needs its own.

### Step 1: the `.vscode` fix

- [x] In `resolveGlobRoot` (`configLoader.ts`), drop the `.vscode` branch. A config in `.vscode` with no version
      takes the folder above as its glob root, as one in `.config` does. While `CSPELL_GLOB_ROOT` is set, both still
      take the root.
- [x] Its own `fix:` PR, from `main`: [#9838].

### Step 2: the config loader context

- [x] The config loader context holds the root and the `legacyGlobBehavior` switch, enabled by default.
- [x] The lint API (`lint()` in `application.mts`, which cspell-action calls; `runLint` in `lint.ts` sets it) sets the
      global config loader context from its root when one was given (not the working directory default) and the switch.
      The CLI passes `--root`, else `CSPELL_ROOT`, as its root. Update the comment in `application.mts`, which says
      `CSPELL_ROOT` stays out. The CLI goes through it. Results don't change, unless someone set `CSPELL_GLOB_ROOT` by
      hand. Setting the config loader context clears the caches that depend on it.
- [x] A config with no `version` and no `globRoot` takes `${root}` as its glob root only when the switch is enabled and
      a root was given.
- [x] Remove the `CSPELL_GLOB_ROOT` side channel:
  - Remove `setEnvironmentVariable(ENV_CSPELL_GLOB_ROOT, …)` from `lint.ts`. The root reaches the loader through the
    config loader context.
  - `resolveGlobRoot` (`configLoader.ts`) stops reading `getEnv`. Version 0.1 takes `${root}` when the config loader
    context says a root was given, else `${cwd}`, as today, so a caller that gives the glob matcher its own root sees no
    change. A config with no version takes `${root}` while the switch applies and the config loader context says a root
    was given. It never reads the root's value: glob roots are resolved when files are matched.
  - `_toInternalSettings` (`CSpellSettingsServer.ts`) resolves a dictionary path in settings without a source against
    the working directory, not `envCSpellGlobRoot`. Resolving those paths is the caller's job. The CLI and
    cspell-action never pass settings without a source that hold dictionary definitions.
  - Nothing reads `CSPELL_GLOB_ROOT` any more, the CLI included: it was only the channel for `--root`. Drop it from
    `cspell/src/environment.ts`, the comment in `application.mts`, and the variables `integration-tests/src/check.ts`
    passes to its cspell runs. Someone who set it by hand sets `"globRoot"` to that folder in the config instead.
  - Remove `ENV_CSPELL_GLOB_ROOT` from cspell-lib's API. A caller that set it gets a build error, which prompts a fix,
    instead of code that silently stops working.
- [x] Update the `globRoot` doc comment (`CSpellSettingsDef.ts`), which says version 0.1 defaults to `${cwd}`: it's
      `${root}` when a root was given, else `${cwd}`. Regenerate the schema.
- [x] Its own `fix:` PR, from `main`: [#9842]. The config loader context landed with it.

### Step 3: the switch's options and the warning

- [ ] The warning, once per config file, naming the file: a root was given, no `version`, no `globRoot`, its own glob
      root isn't the root, and it has a glob tied to its glob root. That's a glob that doesn't start with `**` (after
      any `!`), `${cwd}` or `${root}`. An `ignorePaths` or `overrides` glob with no slash, or only a trailing one,
      matches at any depth, so it isn't tied. It says to use `"globRoot": "${root}"` to keep the legacy behavior, or
      `"."` (`".."` in `.vscode` or `.config`) for the new one.
- [ ] A command-line option for the switch, `--no-legacy-glob-behavior` under "Legacy Options:", and the lint API
      takes it. Disabling it changes the lint cache's context tag.
- [ ] Its own PR: [#9847].
- [ ] The warnings for the main config file and its imports go to `console.warn`, because lint reads them before it
      hands the logger to the reporter. Config files found next to the documents are read later, and their warnings
      reach the reporter. A list of warnings on the import reference lets lint report them all through the reporter. Its
      own PR.
- [ ] cspell-action: an input for the switch (another repo), released after this step.

### Phase 1: file references and the resolver, for reporters

- [ ] Add the file reference type and the per-file resolver in `packages/cspell-lib/src/lib/util/`.
- [ ] The resolver takes over substitution from `EnvSubstitution` for reporters (`normalizeReporters` in
      `normalizeRawSettings.ts`). Reporter errors join the collector's list in the loader until phase 3.
- [ ] Remove the dummy return in `normalizeReporters` (`return s;` after a failed substitution).
- [ ] Add a test file for the resolver. The substitution rules are tested today only through `configLoader.test.ts`;
      `placeholders.test.ts` covers only the syntax.

### Phase 2: dictionary paths

- [ ] Replace `__rawPath`, `__rawBTrie` and `__pathError` (`InternalDictionaryDef.ts`) with file references on the
      definition.
- [ ] `mapDictDefsToInternal` and `mapDictDefToInternal` take a resolver in place of the URL and the optional `env`.
      Settings passed to the API (`CSpellSettingsServer.ts`, `_toInternalSettings`) get a resolver that rejects
      `${env:`, as `checkNoEnv` does today.
- [ ] Remove `substituteDictPath`'s dummy return (`return { path: '' };`) and `rawPathToShow`.
- [ ] The dictionary loader (`SpellingDictionary/DictionaryController/DictionaryLoader.ts`) reads the raw path and
      the error from the references: `CacheEntry.raw`, `loadEntry`, `dictionaryFile`, `failedToLoadDictionary`,
      `failedRawDictionary`, `calcKey`, `loadPathErrorDict`.
- [ ] Move the existence check of substituted local files from `requireFile`/`checkFiles` to the loader, reading the
      references from the normalized definitions: top level, `languageSettings`, overrides and their
      `languageSettings`.
- [ ] Regenerate `packages/cspell-lib/api/api.d.ts`.

### Phase 3: imports

- [ ] `#loadImports` makes a file reference for each import. `resolveFilename`, `importSettings` and `#readImport`
      take it in place of `(name, raw)`.
- [ ] Names handed to the loader directly (`readConfigFile`, `readSettingsAsync`/`loadConfig`, `--config`) call
      `resolveFilename` with no config file. They get a resolver with no `${env:` substitution, relative to the given
      `relativeTo` or the current working directory. The `resolveConfigFileLocation` function calls `FileResolver`
      directly and is unaffected.
- [ ] Fold `isMissingLocalFile` (`configLoader.ts`) and `isFile` (`substituteEnv.ts`) into one existence check in the
      resolver.
- [ ] Remove `EnvSubstitution` and the `env` parameter from `#loadImports`, `mergeImports`, the `normalize*`
      functions, and `DictionarySettings.ts`.
- [ ] `rejectConfigFile` takes the errors gathered from the references.
- [ ] `importSettings` fills a shared `ImportedConfigEntry` from async callbacks and stores the same read error twice
      (the `mergeImports` callback and the check after `pCfgFile`). Store it once, on the reference.

### Phase 4: normalizing

- [ ] Move the `normalize*` calls out of `mergeImports` into a step that takes the config file and its resolver and
      returns the settings and their errors.
- [ ] Keep the catch around each config file's merge in `_mergeConfigFileWithImports` (added in [#9832]) as the
      backstop: anything that still throws rejects the file, and users never see a stack trace.
- [ ] Record each config mistake where it's found instead of throwing it. An error that isn't about a path (a bad
      reporter, a bad `vfs` key, a PnP setup failure) is an error of the config file being loaded: it's reported against
      that file and its setting, and the file is rejected. Every mistake in a file is reported, not only the first.

### Phase 5: the reader

- [ ] Move `readConfigFile`, `cachedConfigFiles`, `cachedPendingConfigFile`, trust (`setIsTrusted`, `isTrustedUrl`),
      the in-memory files (`createCSpellConfigFile`, `toCSpellConfigFile`, `cachedCSpellConfigFileInMemory`) and
      `registerVirtualFiles` out of the loader.
- [ ] Simplify the graph cache entry in `importSettings`, which is filled in by callbacks and stores the read error
      twice.

### Phase 6: `${root}` in paths

- [ ] Setting the config loader context also clears `cacheInternalSettings` and `cwdResolver` in
      `CSpellSettingsServer.ts`, which depend on the working directory. Today they clear only on `onClearCache`, and
      `clearCachedSettingsFiles` doesn't emit that event.
- [ ] The config loader context holds the environment variables and the working directory too. Until it's set, they
      come from the process: `process.env` and `process.cwd()`.
- [ ] The resolver reads `${env:NAME}` values, the working directory, and the root from the config loader context, not
      from `process.env` and `process.cwd()`.
- [ ] The resolver replaces `${root}` like `${cwd}`, `${userHome}` and `${pathSeparator}`.
- [ ] The CLI sets the global config loader context once at startup, for every command that loads config (`lint`,
      `check`, `trace`, `suggestions`, `dictionaries`): its root, working directory, and environment. Today `check`
      takes its root from `CSPELL_ROOT` (`application.mts`).
- [ ] Update [Placeholders in config paths](../config-placeholders/README.md).

### Later

- [ ] v11: the switch is disabled by default. The lint cache's context tag and the form of the flag `--help` shows flip
      with it.
- [ ] v12: the switch is removed.

### Finishing

- [ ] Write one summary in [the config loading history](../../history/config-loading.md) of what changed and why,
      in [#9841].
- [ ] Remove this folder and its line in `docs/designs/README.md`.

## Open questions

- Whether a file reference carries the file it's named in. It would replace the separate `relativeTo` of
  `ConfigurationLoaderFailedToResolveError`, the config URL `rejectConfigFile` takes, and the `__source` a file
  dictionary keeps. Settle in phase 1.
- The name. `FileRef` is close to `ImportFileRef` in cspell-types and `FileReference` in cspell-io. Settle in phase 1.
- `FileRef` becomes visible in `api.d.ts` through `DictionaryDefinitionInternal`, which the public settings types
  reference. Settle in phase 2.
- Which paths get `${root}` in phase 6. Some don't go through the resolver: `cache.cacheLocation` and `gitignoreRoot`
  (`resolveFilePath` in `normalizeRawSettings.ts`, which replaces the first `${cwd}` and a leading `~`), and dictionary
  paths in settings passed to the API (`_toInternalSettings`, then `patchFilename`, with no loader and so no root).
  `globRoot` isn't one of them: it's a glob root, which the glob matcher resolves when files are matched.
- Whether imports later share one type with the public `ImportFileRef` (`filename`, `error`, `referencedBy`). It stays
  as it is in phase 3.
- The config loader context's environment variables: a record, or a lookup that can report "no access". In Deno,
  cspell-lib checks permission before reading a variable, and the error says "no access", not "not set". A record leaves
  that check to the caller. The default global config loader context comes from the process, so the check stays in
  cspell-lib at least for it.
- The `--root` goal: `${cwd}` in a config stays the process's working directory, so with `--root <folder>` from
  elsewhere it isn't `<folder>`. The `globRoot` doc comment already tells people to prefer `${root}`.
- The `--root` goal: only `lint` takes `--root` (`commandLint.ts`). `check`, `trace`, `suggestions` and `dictionaries`
  load config too, and `check` reads only `CSPELL_ROOT` (`application.mts`).
- How code outside the loader reaches the config loader context: the glob matcher (which takes `root` through
  `RootFolderOptions`) and `patchFilename` (`${cwd}` in names handed in directly). Both can wait for phase 6.

## Notes

### What the loader does today

The file `configLoader.ts` has 1,052 lines and six caches.

1. Find config files: `searchForConfig*`, `#extractStopSearchAtURLs`, `#normalizeDirURL`, `resolveDefaultConfig`,
   `getGlobalSettingsAsync`. The `ConfigSearch` class already holds part of it.
2. Read config files: `readConfigFile`, trust, in-memory files, `registerVirtualFiles`.
3. Resolve paths: `resolveFilename`, `#readImport` and `isMissingLocalFile` for imports; the dictionary definition's
   constructor; `normalizeReporters`.
4. Normalize: the `normalize*` calls in `mergeImports`.
5. Load the import graph: `importSettings`, back references, circular imports, PnP setup, merging, `rejectConfigFile`.

### The collector

- `EnvSubstitution` (`substituteEnv.ts`) replaces placeholders, keeps failures in a public `errors` array, and records
  local files for `checkFiles`.
- The `env` parameter is on 14 signature lines, counting overloads: 2 in `configLoader.ts`, 3 in
  `normalizeRawSettings.ts`, 9 in `DictionarySettings.ts`.
- The raw path travels as its own parameter in `configLoader.ts` (`importSettings`, `resolveFilename`, `#readImport`)
  and `SpellingDictionary/DictionaryController/DictionaryLoader.ts`.
- An error reaches the user by five routes: the error on an import reference, the collector's list, `__pathError`, log
  calls, and throws. File references merge the first three.
- The two existence checks differ slightly: `isMissingLocalFile` strips the query and fragment itself; `requireFile`
  cleans the URL with `cleanUrl` before `isFile` sees it.

### Behavior pinned since [#9832]

Tests in `configLoader.test.ts` ("placeholders in config paths", "normalizeSettings with Error", "Validate PnP zero
trust") pin this; keep it through the phases:

- A rejected config file keeps its imports (`__imports`), so their errors are still reported.
- An import's errors and the importing file's own errors are both reported.
- A PnP file that throws during setup rejects the config file instead of throwing.

### Environment variables in cspell-lib

- `--root` sets `CSPELL_GLOB_ROOT`; `CSPELL_ROOT` doesn't. Today they differ in two places, where `--root` gives the
  glob root and `CSPELL_ROOT` doesn't. The config loader context removes the difference:
  - the glob root of a config with no version, including one in `.config` or `.vscode`, while the legacy rule
    applies;
  - the glob root of a config with version 0.1.
- `CSPELL_GLOB_ROOT` is read in two places:
  - `resolveGlobRoot` (`configLoader.ts`): the default glob root of a config file with version 0.1, or with no version
    while the variable is set.
  - `CSpellSettingsServer.ts`: a module-level copy, refreshed on `onClearCache`, used by `resolveCwd()` as the base of
    dictionary paths in settings without a source.
- `cspell lint` sets it only for `--root` (`lint.ts`). `CSPELL_ROOT` is read by the CLI and doesn't set it
  (`application.mts`).
- With it gone, cspell-lib reads environment variables only for `${env:NAME}` in a local config file.

### Caching

- Definitions read through `env` skip the `internalDefs` cache in `mapDictDefToInternal`, so each read sees the current
  environment. Keep that in phase 2.
- `cachedConfig` and `cachedMergedConfig` are keyed by file. With one context per loader, and a flush when the config
  loader context is set, that stays correct once the config loader context is added. The caches aren't keyed by context,
  so no environment value ends up in a key.

### The config loader context

The shape being explored, not final:

```ts
interface ConfigLoaderContext {
    env: Record<string, string | undefined>;
    cwd: URL | undefined; // undefined: read process.cwd() on each use, as today
    root: URL | undefined; // --root, else CSPELL_ROOT; undefined when none is given
    legacyGlobBehavior: boolean; // enabled by default in v10
}

setContext(context: ConfigLoaderContext): void; // sets the context and flushes the caches
```

- `root: undefined` means no root was given. Path resolution uses the root's value, or else the working directory (phase
  6). The glob root rules only ask whether a root was given. The glob matcher resolves `${root}` in a glob root when
  files are matched.
- Never log the config loader context or put it in an error: it holds environment values.
- Callers of the shared loader today: the cspell CLI, through the module-level functions in `defaultConfigLoader.ts`
  (`getDefaultConfigLoaderInternal`); inside cspell-lib, `docValidator`, `determineTextDocumentSettings`,
  `suggestions`, `trace` and `readSettings`; cspell-action, through the lint API; the VS Code extension, which holds
  `getDefaultConfigLoader()` directly.

### The VS Code extension

- It uses `getDefaultConfigLoader()` and calls `setIsTrusted` on it. It's the only caller of `setIsTrusted`.
- It uses one root today: the first workspace folder. Per-folder handling is only for globs.
- If it ever needs several contexts, it creates its own loaders and uses only functions that take a loader. Nothing is
  needed until then.

[#9832]: https://github.com/streetsidesoftware/cspell/issues/9832
[#9838]: https://github.com/streetsidesoftware/cspell/issues/9838
[#9841]: https://github.com/streetsidesoftware/cspell/issues/9841
[#9842]: https://github.com/streetsidesoftware/cspell/issues/9842
[#9847]: https://github.com/streetsidesoftware/cspell/issues/9847
