# Multiple config files: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Why.
- [ ] Explore approaches.
- [ ] Decide the overview.

## Open questions

- `CSPELL_CONFIG_PATH`: does it take more than one file, and with what separator?
- A named file that's missing or fails to load, when others load.
- The same file named twice.
- What `--verbose` and `-v -v` show as the config used.
- The lint API: `LinterCliOptions.config` is `string | CSpellConfigFile`, a public type.
- `cspell init` uses `--config` for the file it writes, so "every command" doesn't include it.

## Notes

### Facts

- Today a repeated `--config` keeps the last file. Checked with 10.6.0: with `--config a.json --config b.json`, only
  `b.json` applies.
- The commands that read a config: `lint`, `trace`, `suggest`, `dictionaries`, and `check`. `lint`, `trace`,
  `suggest`, and `dictionaries` read it with `readConfig` in `packages/cspell/src/util/configFileHelper.ts`. `check`
  passes the path to cspell-lib as `configFile`, a single file.
- `readConfig` already accepts a `CSpellConfigFile`. An in-memory config with `import: [a, b]` merges `a`, then `b`
  on top (`mergeImports` in `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`), and
  reuses the import error handling.
- The lint cache key holds one config path (`packages/cspell/src/lint/cache/cacheFingerprint.ts`).
- Repeatable `lint` flags use `collect` in `packages/cspell/src/commandLint.ts`.
