# Multiple config files: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Why.
- [x] Approach: `--config` can be specified more than once.
- [x] How the specified configs combine with the config found for each file: the closer config goes on top.
- [x] A specified config that the search for a file finds again: it merges on top again, as an imported one does.
- [x] How the specified configs merge with each other: as if one config imported them, in the order specified.
- [x] Settings that only the starting config uses: they follow the import rules too.
- [ ] Build it for `cspell lint`.
- [ ] Whether the change is breaking: decided on the code PR.

## Open questions

None.

## Decided while designing

Easy to change later, so decided without a design question:

- The lint API keeps `config?: string | CSpellConfigFile` for now. An API caller can already pass an in-memory config
  that imports several files, which is what several `--config` flags mean. The CLI can build that config itself, so no
  public type changes.
- `CSPELL_CONFIG_PATH` and `CSPELL_DEFAULT_CONFIG_PATH` still take one file. `--config` replaces `CSPELL_CONFIG_PATH`,
  as today.
- A specified file that's missing or fails to load is handled as a failed import is today: a configuration error, no
  files checked, and exit code 1. Checked with 10.6.0: a missing `--config` file and a missing import give the same
  result.
- The same file specified twice follows the import rules.
- The cache key follows the merged settings the run uses.
- What the "Config Files Found" message and `-v -v` show is settled in the code.
- `cspell init` is unchanged. It uses `--config` for the file it writes.

## Notes

### Facts

- Today a repeated `--config` keeps the last file. Checked with 10.6.0: with `--config a.json --config b.json`, only
  `b.json` applies.
- The config found for each file is merged on top of the starting config: `mergeSettings(settings, localConfig)` in
  `shouldCheck` in `packages/cspell-lib/src/lib/textValidation/docValidator.ts`. The search takes the first config it
  finds walking up.
- A config imported by the starting config, that the search for a file finds again, merges on top again. Checked
  with 10.6.0: a specified config that imports `packages/foo/cspell.json` (`language: de`) and sets `language: en` gives
  files in `packages/foo/` `language: de`.
- With `--config`, `--stop-config-search-at .` brings back the root's config, merged on top of the specified one. Files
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
