# Trust: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## To do

- [ ] Decide the rest of the overview: the [open questions](#open-questions) marked "overview".
  - [x] A trust level applies to the root, decided 2026-12-03. A file under the root runs only as the root's level
        allows, whoever names or imports it. At the middle level, only files named on the command line run there.
  - [ ] One setting with named levels, with the flags as presets.
  - [ ] Which level applies outside the root: folders above it, and files named there.
  - [ ] Whether config files can set trust.
  - [ ] Same config, same result in the CLI, the ESLint plugin, and the VS Code extension.
  - [ ] Whether zero trust stays a level.
  - [ ] Reporters under the root at the middle level.
  - [ ] Rewrite the README's Overview for these decisions. Until then, its level table and its zero trust reason
        describe trust by naming.
- [ ] Agree on the whole overview.
- [ ] Work through each part.
- [ ] Settle the whole-feature questions in the [design questions](../../design-questions.md).

## Open questions

- Overview: one setting with named levels, with the flags as presets. It would give the lint API
  (`CSpellApplicationOptions`) one value instead of booleans, so cspell-action can use it, and need only one environment
  variable. The names themselves settle with the CLI part: `--no-trust` and `--zero-trust` read as synonyms, and nothing
  in `--no-trust` says the named files still run.
- Overview: which level applies outside the root: the folders above it, such as when the root is a subfolder of a
  project, and files named there, such as `-c ~/org/cspell.config.mjs`.
- Overview: whether config files can set trust, or only the CLI flags, the environment, and the lint API.
- Overview: same config, same result. With the v11 default, the CLI skips a JavaScript config that the ESLint plugin
  still runs, and so does the VS Code extension in a trusted workspace.
- Overview: whether zero trust stays a level. With trust by the root, the middle level already stops a named config's
  imports under the root, which was the reason given for zero trust. What zero trust still adds: files under the root
  don't run even when named on the command line.
- Overview: confirm that at the middle level, a config can't load a reporter that lives under the root, such as one
  installed in the project's `node_modules`. Only `--reporter` can. The README's reporter table says a `--config` file
  can name one.
- What users see when cspell skips config code. Settled on 2026-12-03: it isn't an error, it doesn't change the exit
  code, and it's reported. Open: when the report shows. Skips usually show only with `--verbose`.
- Environment variables, raised on 2026-12-03: `CSPELL_ZERO_TRUST`, a `CSPELL_TRUST`, or one `CSPELL_TRUST_LEVEL` that
  takes a level's name. With more than one, how they combine with each other.
- How the levels combine when more than one flag is given. Whether a flag can raise the environment's level is settled:
  it can't.
- `CSPELL_ZERO_TRUST` values: the other boolean environment variables accept `true`, `false`, `t`, `f`, `on`, `off`,
  `yes`, `no`, `1`, and `0`. The reason for the variable isn't recorded yet.
- CLI: which commands get the flags. `lint`, `trace`, `check`, `suggest`, and `dictionaries` take `--config`. `init`
  and `config` take it too, but they parse the file as text and never run its code.
- `CSPELL_CONFIG_PATH` is read in place of `--config`, so it loads before the switch. `CSPELL_DEFAULT_CONFIG_PATH` is
  read after the root search: named, or not?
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
- `setIsTrusted` clears the loader's caches. A config found later that imports a named file, such as
  `packages/a/cspell.json` importing the named `cspell.config.mjs`, reads it again, and the read fails as untrusted. The
  design says a loaded file isn't loaded again, so the switch has to keep the files loaded before it.
- `readConfig` in `packages/cspell/src/util/configFileHelper.ts` loads the named files and resolves their imports, or,
  without them, searches from the root. For `--no-trust`, the switch goes between the two: after the named files load,
  before the root search. For `--zero-trust`, it goes before the named files load.
- Reporters come only from the top-level config, in `packages/cspell/src/lint/lint.ts`:
  `cfg.options.reporter ?? configInfo.config.reporters`. That's the `--config` files, or the config the root search
  finds. Configs found near each file never add reporters.
- A config error in a config found near a file is reported once, counts as an error, and makes the exit code non-zero.
  `--continue-on-error` only affects the config loaded at startup.
- cspell loads `cspell-default.json` from `@cspell/cspell-bundled-dicts`, which imports `cspell-default.config.js`.
- The VS Code extension already uses the same switch for untrusted workspaces.
- cspell already follows the order of precedence. `globRoot` in a config overrides `CSPELL_GLOB_ROOT`. `--config`
  overrides `CSPELL_CONFIG_PATH`. `--follow-symlinks` and `--glob-symlinks` override their environment variables, which
  have no config setting. `CSPELL_DEFAULT_CONFIG_PATH` is read only when no config is found.
- `--root` reaches cspell-lib by setting `CSPELL_GLOB_ROOT` (`lint.ts:97-98`), so for glob roots it sits at the
  environment's level, and a config's `globRoot` overrides it. A trust setting passed down the same way would lose the
  rule that the command line can't raise the environment's level.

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
