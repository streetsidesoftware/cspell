# Trust: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Decide the overview.
  - [x] One setting with three levels, full, low, and zero, decided 2026-12-03.
  - [x] At low, load the configs named on the command line, then stop running config code, decided 2026-12-22. It
        replaces the 2026-12-03 decision to decide for each file by where it lives, which was made without knowing what
        it would cost to build.
  - [x] At zero, no config code runs except cspell's own, decided 2026-12-03. JSON, YAML, and TOML configs still load.
  - [x] Config files don't set trust, decided 2026-12-03. A setting can be added later.
  - [x] Each host keeps its own default, decided 2026-12-03.
  - [x] A reporter named in a config counts as an import of that config, decided 2026-12-03.
  - [x] `${env:NAME}` in config paths is replaced only at full, and `--no-env-substitution` disables it there too,
        decided 2026-12-22.
- [ ] `--no-env-substitution`, in its own PR, before the trust levels.
- [x] Agree on the whole overview, approved 2026-12-22. With it:
  - an API caller that passes no level gets the command line's default;
  - a file named through the lint API counts as named on the command line;
  - the `${env:NAME}` setting is enabled by default, and the API can set it too.
- [ ] Work through each part.
  - [ ] The command line, the environment variable, and the API.
  - [ ] Loading: flip the switch after the named configs, and reporters.
  - [ ] Which files count as cspell's own.
  - [ ] Reporting skipped config code.
- [ ] Settle the whole-feature questions in the [design questions](../../design-questions.md).

## Open questions

- Names, with the CLI part: the flag, its shorthands, the levels, the environment variable (such as
  `CSPELL_TRUST_LEVEL`), and the lint API option (`CSpellApplicationOptions`). The old `--no-trust` and `--zero-trust`
  read as synonyms.
- With the CLI part: what an unrecognized level does, in the flag, the environment variable, and the lint API.
- Later, if config files get a trust setting: when config settings merge, which file's setting takes precedence.
  People will want trust settings in their own config, the one they use. Other people's files are the hard part.
- When the report of skipped config code shows. Skips usually show only with `--verbose`.
- How the levels combine when more than one flag is given.
- CLI: which commands get the flags. `lint`, `trace`, `check`, `suggest`, and `dictionaries` take `--config`. `init`
  and `config` take it too, but they parse the file as text and never run its code.
- `CSPELL_CONFIG_PATH` is read in place of `--config`: does it count as named on the command line?
  `CSPELL_DEFAULT_CONFIG_PATH` is read after the root search: named, or not?
- Which packages count as cspell's own. `@cspell/cspell-json-reporter` is a dependency of `cspell`, and
  `@cspell/cspell-junit-reporter` isn't.
- Yarn Plug'n'Play files (`.pnp.js`, `.pnp.cjs`) aren't loaded while untrusted. Confirm that's wanted.

## Notes

### How it works today

- cspell-lib already has the switch: `IConfigLoader.setIsTrusted(false)` in
  `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`. While untrusted, the config search
  doesn't look for `.js`, `.cjs`, `.mjs`, `.ts`, `.mts`, or `.cts` files, reading one fails with an untrusted URL error,
  and Plug'n'Play files aren't loaded. Nothing in cspell calls it yet. The VS Code extension uses it for untrusted
  workspaces.
- `readConfig` in `packages/cspell/src/util/configFileHelper.ts` loads the named files and resolves their imports, or,
  without them, searches from the root. At low, the switch flips after the named files, and before that search.
- Left to add to the switch:
  - Reporting skips. While untrusted, the search doesn't see a JavaScript or TypeScript config, so it can't report one.
    It walks on up, and a parent folder's config loads in its place.
  - Reporters. They load outside the config loader, in `packages/cspell/src/lint/lint.ts`:
    `cfg.options.reporter ?? configInfo.config.reporters`. That's the `--config` files, or the config the root search
    finds. Configs found near each file never add reporters.
- cspell loads `cspell-default.json` from `@cspell/cspell-bundled-dicts`, which imports `cspell-default.config.js`.
- cspell already follows the order of precedence. `--root` overrides `CSPELL_ROOT`. `--config` overrides
  `CSPELL_CONFIG_PATH`. `--follow-symlinks` and `--glob-symlinks` override their environment variables, which have no
  config setting. `CSPELL_DEFAULT_CONFIG_PATH` is read only when no config is found.
- The trust level changes a file's result, so it joins the lint cache's context tag, as `legacyGlobBehavior` does
  (`cacheFingerprint.ts`).
- The [config loader split](../config-loader-split/README.md) moves reading and trust out of the loader in its paths
  phase 5.

### CLI

- v10: `--trust` hidden, since it matches the default, as with `--config-search`. v11: `--trust` shown. A hidden flag
  still works, and `cspell --help --verbose` lists it.

### Who it affects

- People running the CLI, locally and in CI: opt-in in v10.
- Config authors: at low, a JavaScript or TypeScript config that wasn't named on the command line, or imported by one
  that was, doesn't run. JSON, YAML, and TOML configs work as before.
- Config authors: at low, `${env:NAME}` isn't replaced in any config. They need `--trust`, or a JavaScript config named
  on the command line. The placeholder isn't documented, so few configs should use it.
- cspell-action: it calls the lint API, not the CLI. Unless it passes a level, it gets the command line's default, so
  `low` in v11.
- cspell-lib users, the VS Code extension (it has its own workspace trust), and the ESLint plugin: unchanged.

### Out of scope (draft)

- Trusted locations by glob. The `WorkspaceTrustSettings` type in cspell-types exists, but nothing reads it.
- Other permissions, such as which files a config may read, or remote URLs.
