# Multiple config files: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Why.
- [x] Approach: `--config` can be given more than once.
- [ ] How the named configs combine with the config found for each file.
- [ ] A named config that the search for a file finds again.
- [ ] Settings that only the starting config uses.
- [ ] Agree on the whole overview.

## Open questions

Overview:

- The config found for each file merges on top of the starting config, so a closer config overrides every named
  config. Does the order the user gives cover only the named configs?
- A named config that the search for a file finds again is merged on top a second time. With
  `--config packages/foo/cspell.json --config cspell.ci.json`, files in `packages/foo/` get the foo config over
  `cspell.ci.json`, the reverse of the order given.
- Naming any config keeps the root's config out. Naming the root's own config brings it back. Is anything more needed?
- `files`, `ignorePaths`, `useGitignore`, `reporters`, and the cache settings come only from the starting config. How
  they combine across named configs decides what gets checked.
- Are the named configs merged as if imported by one config? That would bring the import rules: paths resolve against
  each file's folder, and load errors are handled the same way.
- What counts as the config for the cache key, the "Config Files Found" message, and `-v -v`.

Parked details:

- `CSPELL_CONFIG_PATH` and `CSPELL_DEFAULT_CONFIG_PATH`: do they take more than one file?
- A named file that's missing or fails to load, when others load.
- The same file named twice.
- The lint API: `LinterCliOptions.config` is `string | CSpellConfigFile`, a public type.
- `cspell init` uses `--config` for the file it writes.
- A repeated `--config` changes from "the last one replaces" to "merge": whether that's breaking.

## Notes

### Facts

- Today a repeated `--config` keeps the last file. Checked with 10.6.0: with `--config a.json --config b.json`, only
  `b.json` applies.
- The config found for each file is merged on top of the starting config: `mergeSettings(settings, localConfig)` in
  `shouldCheck` in `packages/cspell-lib/src/lib/textValidation/docValidator.ts`. The search takes the first config it
  finds walking up.
- With `--config`, `--stop-config-search-at .` brings back the root's config, merged on top of the named one. Files
  with a closer config don't get it.
- The commands that read a config: `lint`, `trace`, `suggest`, `dictionaries`, and `check`. `lint`, `trace`,
  `suggest`, and `dictionaries` read it with `readConfig` in `packages/cspell/src/util/configFileHelper.ts`. `check`
  passes the path to cspell-lib as `configFile`, a single file.
- `readConfig` accepts a `CSpellConfigFile`. An in-memory config with `import: [a, b]` merges `a`, then `b` on top
  (`mergeImports` in `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`).
- The lint cache key holds one config path (`packages/cspell/src/lint/cache/cacheFingerprint.ts`).
- Repeatable `lint` flags use `collect` in `packages/cspell/src/commandLint.ts`. `--file [file...]` is variadic.
  `--locale` takes a comma list in one value.
