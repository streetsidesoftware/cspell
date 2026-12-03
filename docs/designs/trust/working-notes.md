# Trust: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [ ] Decide the rest of the overview: the [open questions](#open-questions) marked "overview".
- [ ] Agree on the whole overview.
- [ ] Work through each part.
- [ ] Settle the whole-feature questions in the [design questions](../../design-questions.md).

## Open questions

- Overview: what users see when cspell skips a JavaScript or TypeScript config file or a reporter: nothing, a warning,
  or an error.
- Overview: the lint API (`CSpellApplicationOptions`) gets the same option, so cspell-action can use it.
- Overview: trust is set with the CLI flags and the lint API, not with a config setting.
- CLI: which commands get the flags. `lint`, `trace`, `check`, `suggest`, and `dictionaries` take `--config`.
- `CSPELL_CONFIG_PATH` is read in place of `--config`, so it loads before the switch. `CSPELL_DEFAULT_CONFIG_PATH` is
  read after the root search: named, or not?
- Reporters: which names still load under `--no-trust`, such as `default` and reporters that ship with cspell.
- Yarn Plug'n'Play files (`.pnp.js`, `.pnp.cjs`) aren't loaded while untrusted. Confirm that's wanted.

## Notes

### How it works today

- cspell-lib already has the switch: `IConfigLoader.setIsTrusted(false)` in
  `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`. While untrusted, the config search
  doesn't look for `.js`, `.cjs`, `.mjs`, `.ts`, `.mts`, or `.cts` files, reading one fails with an untrusted URL error,
  and Plug'n'Play files aren't loaded. Nothing in cspell calls it yet.
- `setIsTrusted` clears the loader's caches. cspell keeps the merged config from `readConfig` in memory and doesn't read
  the named files again, so clearing them is harmless.
- `readConfig` in `packages/cspell/src/util/configFileHelper.ts` loads the named files and resolves their imports, or,
  without them, searches from the root. The switch goes between the two: after the named files load, before the root
  search.
- Reporters come only from the top-level config, in `packages/cspell/src/lint/lint.ts`:
  `cfg.options.reporter ?? configInfo.config.reporters`. That's the `--config` files, or the config the root search
  finds. Configs found near each file never add reporters.
- A config error in a config found near a file counts toward that file's config errors, and the exit code.

### CLI

- v10: `--no-trust` shown, `--trust` hidden, as with `--config-search` and `--no-config-search`. v11: `--trust` shown,
  `--no-trust` hidden, as with `--follow-symlinks`. A hidden flag still works, and `cspell --help --verbose` lists it.

### Who it affects

- People running the CLI, locally and in CI: opt-in in v10.
- Config authors: with `--no-trust`, a JavaScript or TypeScript config that wasn't named with `--config` doesn't run.
  JSON, YAML, and TOML configs work as before.
- cspell-action: it calls the lint API, not the CLI.
- cspell-lib users, the VS Code extension (it has its own workspace trust), and the ESLint plugin: unchanged.

### Out of scope (draft)

- Trusted locations by glob. The `WorkspaceTrustSettings` type in cspell-types exists, but nothing reads it.
- Other permissions, such as which files a config may read, or remote URLs.
