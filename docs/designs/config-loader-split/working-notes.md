# Config loader split: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the work is finished. The code is the
source of truth.

## To do

### Glob roots 1: the `.vscode` fix

- [ ] In `resolveGlobRoot` (`configLoader.ts`), drop the `.vscode` branch. A config in `.vscode` with no version
      takes the folder above as its glob root, as one in `.config` does. While `CSPELL_GLOB_ROOT` is set, both still
      take the root.
- [ ] Its own `fix:` PR, from `main`.

### Glob roots 2: the config loader context

- [ ] Add the config loader context type, holding the root, the default glob root and the `legacyGlobBehavior` switch
      (the shape being explored is in Notes). The switch is enabled by default.
- [ ] `setContext` on the shared loader sets the global config loader context and clears every cache that depends on it.
      That includes `cacheInternalSettings` and `cwdResolver` in `CSpellSettingsServer.ts`, which today clear only on
      `onClearCache`. `clearCachedSettingsFiles` doesn't emit that event.
- [ ] Until it's set, the global config loader context has no root, no default glob root, and the switch enabled.
- [ ] `createConfigLoader` takes a context, for a caller that needs its own.
- [ ] The lint API (`lint()` in `lint.ts`, which cspell-action calls) sets the global config loader context from its
      root and the switch, as `CSPELL_GLOB_ROOT` is set today. Its root sets both the root and the default glob root. It
      also takes a default glob root, used when no root is given, so the CLI can pass `CSPELL_GLOB_ROOT`. The CLI goes
      through it. Results don't change. Setting the config loader context clears the caches that depend on it.
- [ ] A config with no `version` and no `globRoot` takes the default glob root as its glob root only when the switch
      is enabled and a default glob root was given.
- [ ] Remove the `CSPELL_GLOB_ROOT` side channel:
  - Remove `setEnvironmentVariable(ENV_CSPELL_GLOB_ROOT, …)` from `lint.ts`. The root reaches the loader through the
    config loader context.
  - `resolveGlobRoot` (`configLoader.ts`) takes the default glob root from the config loader context, not from
    `getEnv`. The default glob root applies to version 0.1, and to a config with no version while the legacy switch
    applies. Version 0.1 falls back to `${cwd}` when no default glob root was given.
  - `_toInternalSettings` (`CSpellSettingsServer.ts`) resolves a dictionary path in settings without a source against
    the working directory, not `envCSpellGlobRoot`. Resolving those paths is the caller's job. The CLI and
    cspell-action never pass settings without a source that hold dictionary definitions.
  - The CLI reads `CSPELL_GLOB_ROOT` (`cspell/src/environment.ts`) when `--root` isn't given, and passes it on as the
    default glob root only. Lint's root and `${root}` never see it. cspell-lib honors the variable in every command
    today, so the CLI passes it for every command. Update the comment in `application.mts`.
  - Mark `ENV_CSPELL_GLOB_ROOT` in cspell-lib's API deprecated: cspell-lib no longer reads it.

### Glob roots 3: the switch's options and the warning

- [ ] The warning, once per config file, naming the file: a root was given, no `version`, no `globRoot`, its own glob
      root isn't the root, and it has a glob tied to its glob root. That's a glob that doesn't start with `**` (after
      any `!`), `${cwd}` or `${root}`. It says to add `"globRoot": "${root}"`, or to check the globs and disable the
      switch.
- [ ] A command-line option for the switch, and the lint API takes it.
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
      `relativeTo` or the current working directory. `resolveConfigFileLocation` calls `FileResolver` directly and is
      unaffected.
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
- [ ] Remove the catch around each config file's merge in `_mergeConfigFileWithImports` (added in cspell#9832), once
      a config mistake no longer throws and `setupPnp` and `registerVirtualFiles` report their own errors as
      rejections. This waits on the open question about errors that aren't about a path: a project's PnP file can
      always throw. While the catch stays, the first throw stops the remaining checks, a config mistake and a cspell
      bug both show as "Failed to load", and messages such as "Invalid Reporter" don't name the path.

### Phase 5: the reader

- [ ] Move `readConfigFile`, `cachedConfigFiles`, `cachedPendingConfigFile`, trust (`setIsTrusted`, `isTrustedUrl`),
      the in-memory files (`createCSpellConfigFile`, `toCSpellConfigFile`, `cachedCSpellConfigFileInMemory`) and
      `registerVirtualFiles` out of the loader.
- [ ] Simplify the graph cache entry in `importSettings`, which is filled in by callbacks and stores the read error
      twice.

### Phase 6: `${root}` in paths

- [ ] The config loader context gains the environment variables and the working directory. Until it's set, they come
      from the process: `process.env` and `process.cwd()`.
- [ ] The resolver reads `${env:NAME}` values, the working directory, and the root from the config loader context, not
      from `process.env` and `process.cwd()`.
- [ ] The resolver replaces `${root}` like `${cwd}`, `${userHome}` and `${pathSeparator}`.
- [ ] The CLI sets the global config loader context once at startup, for every command that loads config (`lint`,
      `check`, `trace`, `suggestions`, `dictionaries`): its root, working directory, and environment. Today `check`
      takes its root from `CSPELL_ROOT` (`application.mts`).
- [ ] Update [Placeholders in config paths](../config-placeholders/README.md).

### Later

- [ ] v11: the switch is disabled by default.
- [ ] v11: remove `ENV_CSPELL_GLOB_ROOT` from cspell-lib's API.
- [ ] v12: the switch is removed.

### Finishing

- [ ] Remove this folder and its line in `docs/designs/README.md`.

## Open questions

- Whether a file reference carries the file it's named in. It would replace the separate `relativeTo` of
  `ConfigurationLoaderFailedToResolveError`, the config URL `rejectConfigFile` takes, and the `__source` a file
  dictionary keeps.
- The name. `FileRef` is close to `ImportFileRef` in cspell-types and `FileReference` in cspell-io.
- `FileRef` becomes visible in `api.d.ts` through `DictionaryDefinitionInternal`, which the public settings types
  reference. Settle in phase 2.
- Which paths get `${root}` in phase 6. Some don't go through the resolver: `cache.cacheLocation` and `gitignoreRoot`
  (`resolveFilePath` in `normalizeRawSettings.ts`, which replaces the first `${cwd}` and a leading `~`), `globRoot`
  (`resolveGlobRoot`, which keeps `${root}` for the glob matcher), and dictionary paths in settings passed to the API
  (`_toInternalSettings`, then `patchFilename`, with no loader and so no root).
- Whether imports later share one type with the public `ImportFileRef` (`filename`, `error`, `referencedBy`). It stays
  as it is in phase 3.
- The config loader context's environment variables: a record, or a lookup that can report "no access". In Deno,
  cspell-lib checks permission before reading a variable, and the error says "no access", not "not set". A record leaves
  that check to the caller. The default global config loader context comes from the process, so the check stays in
  cspell-lib at least for it.
- Whether `CSPELL_ROOT` gets the same effects as `--root` once the config loader context holds the root, in the three
  places listed under [Environment variables in cspell-lib](#environment-variables-in-cspell-lib). One root in the
  config loader context does that; keeping them apart means the config loader context records whether `--root` set the
  root. `CSPELL_ROOT` isn't in a release yet.
- Where errors that aren't about a path go. They have no file reference and throw today: a reporter that isn't a
  string or an array starting with one (`normalizeRawSettings.ts`), a bad `vfs` key (the `assert` in
  `registerVirtualFiles`), and a PnP setup failure (`setupPnp`). The first could join normalizing's errors (phase 4);
  the other two happen in the loader.
- When the config loader context's working directory gets its default: read from `process.cwd()` on each use, as today,
  or captured when the config loader context is set.
- How code outside the loader reaches the config loader context: the glob matcher (which takes `root` through
  `RootFolderOptions`) and `patchFilename` (`${cwd}` in names handed in directly). Both can wait for phase 6.

## Notes

### What the loader does today

`configLoader.ts` has 1,052 lines and six caches.

1. Find config files: `searchForConfig*`, `#extractStopSearchAtURLs`, `#normalizeDirURL`, `resolveDefaultConfig`,
   `getGlobalSettingsAsync`. `ConfigSearch` already holds part of it.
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

### Behavior pinned since cspell#9832

Tests in `configLoader.test.ts` ("placeholders in config paths", "normalizeSettings with Error", "Validate PnP zero
trust") pin this; keep it through the phases:

- A rejected config file keeps its imports (`__imports`), so their errors are still reported.
- An import's errors and the importing file's own errors are both reported.
- A PnP file that throws during setup rejects the config file instead of throwing.

### Environment variables in cspell-lib

- `--root` sets `CSPELL_GLOB_ROOT`; `CSPELL_ROOT` doesn't. After the `.vscode` fix, they differ in three places,
  where `--root` gives the root and `CSPELL_ROOT` doesn't:
  - the glob root of a config with no version, including one in `.config` or `.vscode`, while the legacy rule
    applies;
  - the glob root of a config with version 0.1;
  - the base of dictionary paths in settings without a source (`resolveCwd()` in `CSpellSettingsServer.ts`).
- `CSPELL_GLOB_ROOT` is read in two places:
  - `resolveGlobRoot` (`configLoader.ts`): the default glob root of a config file with version 0.1, with no version
    while the variable is set, or in `.vscode` with no version.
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
    cwd: URL | undefined; // defaults to process.cwd()
    root: URL | undefined; // defaults to cwd
    defaultGlobRoot: URL | undefined; // the root when one is given, else CSPELL_GLOB_ROOT from the CLI
    legacyGlobBehavior: boolean; // enabled by default in v10
}

setContext(context: ConfigLoaderContext): void; // sets the context and flushes the caches
```

- The root is for `${root}`. The default glob root is for the glob root rules in `resolveGlobRoot`. When it's
  undefined, none was given: version 0.1 uses `${cwd}`, and the legacy rule doesn't apply. The root supplies the default
  glob root, never the other way. The name keeps it apart from the `globRoot` setting in a config file.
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
