# Config loader split: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the work is finished. The code is the
source of truth.

## To do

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

### Phase 4: normalizing

- [ ] Move the `normalize*` calls out of `mergeImports` into a step that takes the config file and its resolver and
      returns the settings and their errors.

### Phase 5: the reader

- [ ] Move `readConfigFile`, `cachedConfigFiles`, `cachedPendingConfigFile`, trust (`setIsTrusted`, `isTrustedUrl`),
      the in-memory files (`createCSpellConfigFile`, `toCSpellConfigFile`, `cachedCSpellConfigFileInMemory`) and
      `registerVirtualFiles` out of the loader.
- [ ] Simplify the graph cache entry in `importSettings`, which is filled in by callbacks and stores the read error
      twice.

### Phase 6: `${root}` in paths

- [ ] `getDefaultConfigLoader(root?)`, defaulting to the current working directory, with one loader per root in a
      static map. The same option on `createConfigLoader`.
- [ ] Key the map by the working directory when `getDefaultConfigLoader()` is called, not at the first call.
- [ ] `clearCachedSettingsFiles()` clears every loader. The `onClearCache` event already reaches all of them.
- [ ] The resolver replaces `${root}` like `${cwd}`, `${userHome}` and `${pathSeparator}`.
- [ ] Callers that know the root pass it: `cspell lint`, `docValidator`, and the module-level wrappers in
      `defaultConfigLoader.ts`.
- [ ] Update [Placeholders in config paths](../config-placeholders/README.md).
- [ ] Remove the `CSPELL_GLOB_ROOT` side channel:
  - `cspell lint` passes the root to the loader in place of `setEnvironmentVariable(ENV_CSPELL_GLOB_ROOT, …)`
    (`lint.ts`).
  - `resolveGlobRoot` (`configLoader.ts`) takes the default glob root from the loader's root, not from `getEnv`. The
    loader must know whether the caller gave the root or it's the default. Today the variable is set only for
    `--root`, so the branch for a config with no version fires only then, and `.vscode` falls back to `${cwd}`. A root
    that defaults to the cwd must not trigger them.
  - `_toInternalSettings` (`CSpellSettingsServer.ts`) stops reading `envCSpellGlobRoot` for the base of a dictionary
    path in settings without a source.
  - Drop `CSPELL_GLOB_ROOT` from `cspell/src/environment.ts`, the comment in `application.mts`, and the variables
    `integration-tests/src/check.ts` passes to its cspell runs.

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
- What dictionary paths in settings passed to the API, with no source, resolve against once `CSPELL_GLOB_ROOT` is gone:
  the current working directory, or a root the caller passes.
- What happens to `ENV_CSPELL_GLOB_ROOT`, exported by cspell-lib (`api.d.ts`), and to someone who sets
  `CSPELL_GLOB_ROOT` themselves. It isn't in the user docs, only in the API reference.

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

### Environment variables in cspell-lib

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
- `cachedConfig` and `cachedMergedConfig` are keyed by file. With one root per loader, that stays correct in phase 6.

### The VS Code extension

- It uses `getDefaultConfigLoader()` and calls `setIsTrusted` on it. It's the only caller of `setIsTrusted`.
- It uses one root today: the first workspace folder. Per-folder handling is only for globs.
- If it ever asks for a loader per folder, those loaders must share trust. Nothing is needed until then.
