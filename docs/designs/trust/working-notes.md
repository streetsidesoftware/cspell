# Trust: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [x] Decide the overview.
  - [x] A trust level applies to the root, decided 2026-12-03. A file under the root runs only as the root's level
        allows, whoever names or imports it. At the middle level, only files named on the command line run there.
  - [x] One setting with three levels, full, low, and zero, decided 2026-12-03. One flag, one environment variable,
        and one lint API option set it, and `--trust`, `--low-trust`, and `--zero-trust` are shorthands for it. The
        names are placeholders until the CLI part.
  - [x] Outside the root, only what you name, decided 2026-12-03. Files outside the root that are named on the
        command line, and what they import from outside the root, run at full and low. Configs found above the root,
        and files that a config under the root imports, even when that config is named, follow the root's level.
        With `--root`, your own JavaScript config needs `-c`.
  - [x] At zero, no config code runs except cspell's own, wherever it lives, decided 2026-12-03. JSON, YAML, and TOML
        configs still load.
  - [x] Config files don't set trust, decided 2026-12-03. A setting can be added later.
  - [x] Each host keeps its own default, decided 2026-12-03. The VS Code extension follows workspace trust, the ESLint
        plugin keeps running config code, and other API callers pass a level.
  - [x] Zero trust stays a level, decided with the one setting.
  - [x] A reporter named in a config counts as an import of that config, decided 2026-12-03. At the middle level, a
        reporter under the root loads only when named with `--reporter`. A reporter outside the root loads when
        `--reporter` names it, or a config that lives outside the root and is named on the command line names it. A
        config under the root never picks a reporter that loads, even when it's named on the command line. At zero, only
        cspell's own reporters load.
  - [x] Rewrite the README's Overview for these decisions.
  - [x] `${env:NAME}` in config paths is replaced only at full, decided 2026-12-22. At low and zero it's never
        replaced, not even in a file named on the command line. The other placeholders work at every level.
  - [x] The replacement gets a setting of its own in the config loader and a command line flag, decided 2026-12-22.
        It's replaced only when the level is full and the setting is enabled.
  - [x] The flag is `--no-env-substitution`, decided 2026-12-22.
  - [ ] Proposed, waiting for approval with the overview: the setting is enabled by default, as cspell behaves today,
        and the API can set it too.
  - [x] A path whose `${env:NAME}` isn't replaced is handled like any other path that isn't found, decided 2026-12-22.
        When a missing dictionary should fail a file is a separate question, for another time.
- [ ] Agree on the whole overview.
  - [ ] Proposed while reviewing the overview, waiting for approval with it: an API caller that passes no level gets
        the command line's default, and a file named through the lint API counts as named on the command line.
- [ ] Work through each part.
- [ ] Settle the whole-feature questions in the [design questions](../../design-questions.md).

## Open questions

- Names, with the CLI part: the flag, its shorthands, the levels, the environment variable (such as
  `CSPELL_TRUST_LEVEL`), and the lint API option (`CSpellApplicationOptions`). The old `--no-trust` and `--zero-trust`
  read as synonyms.
- With the CLI part: what an unrecognized level does, in the flag, the environment variable, and the lint API.
- Later, if config files get a trust setting: when config settings merge, which file's setting takes precedence.
  People will want trust settings in their own config, the one they use. Other people's files are the hard part.
- What users see when cspell skips config code. Settled on 2026-12-03: it isn't an error, it doesn't change the exit
  code, and it's reported. Open: when the report shows. Skips usually show only with `--verbose`.
- How the levels combine when more than one flag is given. Whether a flag can raise the environment's level is settled:
  it can't.
- CLI: which commands get the flags. `lint`, `trace`, `check`, `suggest`, and `dictionaries` take `--config`. `init`
  and `config` take it too, but they parse the file as text and never run its code.
- `CSPELL_CONFIG_PATH` is read in place of `--config`: does it count as named on the command line?
  `CSPELL_DEFAULT_CONFIG_PATH` is read after the root search: named, or not?
- Which packages count as cspell's own. `@cspell/cspell-json-reporter` is a dependency of `cspell`, and
  `@cspell/cspell-junit-reporter` isn't.
- Yarn Plug'n'Play files (`.pnp.js`, `.pnp.cjs`) aren't loaded while untrusted. Confirm that's wanted.
- Possible standing rule: cspell's own files are trusted at every level. It may hold for later permissions work too.

## Notes

### How it works today

- cspell-lib already has the switch: `IConfigLoader.setIsTrusted(false)` in
  `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`. While untrusted, the config search
  doesn't look for `.js`, `.cjs`, `.mjs`, `.ts`, `.mts`, or `.cts` files, reading one fails with an untrusted URL error,
  and Plug'n'Play files aren't loaded. Nothing in cspell calls it yet.
- While untrusted, the search doesn't see a JavaScript or TypeScript config, so it can't report one. It walks on up, and
  a parent folder's config loads in its place.
- `setIsTrusted` is one switch for the whole loader, and it clears the loader's caches. Trust by the root decides per
  file, by where the file lives and whether the command line named it, so the switch alone doesn't fit.
- `readConfig` in `packages/cspell/src/util/configFileHelper.ts` loads the named files and resolves their imports, or,
  without them, searches from the root.
- Reporters come only from the top-level config, in `packages/cspell/src/lint/lint.ts`:
  `cfg.options.reporter ?? configInfo.config.reporters`. That's the `--config` files, or the config the root search
  finds. Configs found near each file never add reporters.
- A config error in a config found near a file is reported once, counts as an error, and makes the exit code non-zero.
  `--continue-on-error` only affects the config loaded at startup.
- cspell loads `cspell-default.json` from `@cspell/cspell-bundled-dicts`, which imports `cspell-default.config.js`.
- The VS Code extension already uses the same switch for untrusted workspaces.
- cspell already follows the order of precedence. `--root` overrides `CSPELL_ROOT`. `--config` overrides
  `CSPELL_CONFIG_PATH`. `--follow-symlinks` and `--glob-symlinks` override their environment variables, which have no
  config setting. `CSPELL_DEFAULT_CONFIG_PATH` is read only when no config is found.
- The root reaches cspell-lib as a value, in the config loader context that lint sets for each run
  (`ConfigLoaderContext`). The trust level can reach it the same way. Passed down as an environment variable instead, it
  would lose the rule that the command line can't raise the environment's level.
- Trust per file needs more than the level: the root, and which files the command line named. The context's root is
  `undefined` when no root is given, and the glob root rules rely on that, so trust needs the actual root separately.
  Only lint sets the context today. Paths phase 6 of the config loader split sets it for every command that loads
  config.
- When a path isn't found today, a missing dictionary is reported as an error and the rest of the config is used. A
  missing import or reporter in the config loaded at startup is a config error, and no files are checked. The exit code
  is 1 in each case.
- A path that isn't replaced counts as not found without looking it up. cspell never reads a path with the placeholder
  left in it.
- [Placeholders in config paths](../config-placeholders/README.md) rejects the config file when a path gets no
  substitution. For a dictionary path, that differs from the rule here, so update that design when this is built. A
  variable that isn't set still rejects the file.
- The loader caches one result per imported file, by its URL and with its imports merged in (`importSettings` in
  `configLoader.ts`). At low, a config outside the root that is a JavaScript config, or imports one from outside the
  root, can have two results, depending on which config imports it. The cache has to tell them apart.
- The trust level and the replacement setting change a file's result, so both join the lint cache's context tag, as
  `legacyGlobBehavior` does (`cacheFingerprint.ts`).
- The [config loader split](../config-loader-split/README.md) moves reading and trust out of the loader in its paths
  phase 5, and gives each config file a resolver that knows whether `${env:NAME}` may be replaced in it.

### CLI

- v10: `--trust` hidden, since it matches the default, as with `--config-search`. v11: `--trust` shown. A hidden flag
  still works, and `cspell --help --verbose` lists it.

### Who it affects

- People running the CLI, locally and in CI: opt-in in v10.
- Config authors: at low, a JavaScript or TypeScript config under the root that wasn't named on the command line doesn't
  run. JSON, YAML, and TOML configs work as before.
- Config authors: at low, a JavaScript config that imports a shared JavaScript config package installed under the root
  needs both named, or `--trust`.
- Config authors: at low, `${env:NAME}` isn't replaced in any config. They need `--trust`, or a JavaScript config named
  on the command line. The placeholder isn't documented, so few configs should use it.
- cspell-action: it calls the lint API, not the CLI. Unless it passes a level, it gets the command line's default, so
  `low` in v11.
- cspell-lib users, the VS Code extension (it has its own workspace trust), and the ESLint plugin: unchanged.

### Out of scope (draft)

- Trusted locations by glob. The `WorkspaceTrustSettings` type in cspell-types exists, but nothing reads it.
- Other permissions, such as which files a config may read, or remote URLs.
