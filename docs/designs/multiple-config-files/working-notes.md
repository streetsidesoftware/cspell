# Multiple config files: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Why.
- [x] Approach: `--config` can be given more than once.
- [x] How the named configs combine with the config found for each file: the closer config goes on top.
- [x] A named config that the search for a file finds again: it merges on top again, as an imported one does.
- [x] How the named configs merge with each other: as if one config imported them, in the order given.
- [x] Settings that only the starting config uses: they follow the import rules too.
- [ ] Agree on the whole overview.

## Open questions

Overview: none.

Parked details:

- The cache key: it follows the merged settings the run uses.
- What the "Config Files Found" message and `-v -v` show with several named configs.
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
- A config imported by the starting config, that the search for a file finds again, merges on top again. Checked
  with 10.6.0: a named config that imports `packages/foo/cspell.json` (`language: de`) and sets `language: en` gives
  files in `packages/foo/` `language: de`.
- With `--config`, `--stop-config-search-at .` brings back the root's config, merged on top of the named one. Files
  with a closer config don't get it.
- The commands that read a config: `lint`, `trace`, `suggest`, `dictionaries`, and `check`. `lint`, `trace`,
  `suggest`, and `dictionaries` read it with `readConfig` in `packages/cspell/src/util/configFileHelper.ts`. `check`
  passes the path to cspell-lib as `configFile`, a single file.
- `readConfig` accepts a `CSpellConfigFile`. An in-memory config with `import: [a, b]` merges `a`, then `b` on top
  (`mergeImports` in `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`).
- Imported configs combine `files` and `ignorePaths`, each resolved against its own config's folder. Checked with
  10.6.0: `files: ["a/**"]` in `cspell.json` and `files: ["../b/**"]` in `ci/cspell.ci.json`, imported by one config,
  check both `a/x.txt` and `b/x.txt`, in either import order.
- Settings that aren't combined are replaced by the later config that sets them, including `useGitignore`,
  `reporters`, and `cache` (`_merge` in `packages/cspell-lib/src/lib/Settings/CSpellSettingsServer.ts`).
- With a config that imports others, `-v -v` shows the importing config as "Config file Used", and "Config Files
  Found" is empty.
- The lint cache key holds one config path (`packages/cspell/src/lint/cache/cacheFingerprint.ts`).
- Repeatable `lint` flags use `collect` in `packages/cspell/src/commandLint.ts`. `--file [file...]` is variadic.
  `--locale` takes a comma list in one value.
