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
- [x] `--no-env-substitution`, in its own PR, before the trust levels: streetsidesoftware/cspell#9883.
- [x] Agree on the whole overview, approved 2026-12-22. With it:
  - an API caller that passes no level gets the command line's default;
  - a file named through the lint API counts as named on the command line;
  - the `${env:NAME}` setting is enabled by default, and the API can set it too.
- [x] Work through each part.
  - [x] The command line, the environment variable, and the API.
    - [x] The flag is `--trust-level <level>`, with no `--trust` shorthand, and the variable is `CSPELL_TRUST_LEVEL`,
          decided 2026-12-22.
    - [x] The levels are `full`, `low`, and `zero`. `none` and `0` are accepted for `zero`, decided 2026-12-22.
    - [x] Any other value stops cspell with an error, in the flag and in the variable. The API takes only the three
          names.
    - [x] A config named by `CSPELL_CONFIG_PATH` or `CSPELL_DEFAULT_CONFIG_PATH` counts as named, decided 2026-12-22.
    - [x] `lint`, `trace`, `check`, `suggest`, and `dictionaries` take the flag, because they search for configs. `init`
          and `link` don't: `link` reads only files that the user names or has linked.
    - [x] The API option is `trustLevel`. cspell-types already exports a type `TrustLevel` with the values `trusted`
          and `untrusted`, which nothing reads. The new values get a type with another name, and the old type stays.
  - [x] Loading: flip the switch after the named configs, and reporters.
    - [x] The user's global config gets no special code, decided 2026-12-22. The switch clears what the loader has
          cached, so the global config loads again, untrusted. A JavaScript file it imports gives an import error, and
          files are still checked.
    - [x] A Yarn Plug'n'Play file (`.pnp.cjs`) is project code. It loads for a named config, and not after the switch
          flips.
  - [x] Which files count as cspell's own: the default reporter and the bundled default config.
    - [x] `@cspell/cspell-json-reporter` doesn't, so it loads like any other reporter, decided 2026-12-22.
  - [x] Reporting skipped config code.
    - [x] Always report a skip, once for each file, not only with `--verbose`, decided 2026-12-22.
    - [x] The report states the file and the level, with no advice on how to allow it, decided 2026-12-22. The loader
          reports the fact, and the host shows it.
    - [x] An import of a JavaScript file by a found config stays an import error, as in cspell-lib's untrusted mode,
          decided 2026-12-22.
    - [x] The search goes on after a skip, as cspell-lib's untrusted mode already does, decided 2026-12-22.
- [x] Settle the whole-feature questions in the [design questions](../../design-questions.md).
  - [x] In v10 it's a `feat:`, and not breaking, because the default stays `full`. The new default in v11 is a breaking
        change, in its own PR.
  - [x] Docs: the flag's help text, and the comment on the API option.
- [ ] Build it.
  - [ ] The trust level, in cspell:
    - [ ] the flag, the variable, and the API option;
    - [ ] the switch, after the named configs have loaded;
    - [ ] the `${env:NAME}` replacement, disabled below full, for the named configs too;
    - [ ] the reporters;
    - [ ] the lint cache.
  - [ ] Reporting skipped configs, after the trust level and before v11. How cspell-lib tells cspell what it skipped
        needs its own discussion.
  - [ ] v11: the default becomes `low`.
- [ ] Come back to later:
  - [ ] Dictionary lookup: decide which copy of a dictionary cspell loads at each trust level. See
        [How dictionaries are found](#how-dictionaries-are-found).

## Open questions

- Later, if config files get a trust setting: when config settings merge, which file's setting takes precedence.
  People will want trust settings in their own config, the one they use. Other people's files are the hard part.

## Notes

### How it works today

- cspell-lib already has the switch: `IConfigLoader.setIsTrusted(false)` in
  `packages/cspell-lib/src/lib/Settings/Controller/configLoader/configLoader.ts`. While untrusted, the config search
  doesn't look for `.js`, `.cjs`, `.mjs`, `.ts`, `.mts`, or `.cts` files, reading one fails with an untrusted URL error,
  and Plug'n'Play files aren't loaded. Nothing in cspell calls it yet. The VS Code extension uses it for untrusted
  workspaces.
- `readConfig` in `packages/cspell/src/util/configFileHelper.ts` loads the named files and resolves their imports, or,
  without them, searches from the root. At low, the switch flips after the named files, and before that search.
  `CSPELL_DEFAULT_CONFIG_PATH` is read after the search, so its file has to load as a named one.
- Left to add to the switch:
  - Reporting skips. While untrusted, the search doesn't see a JavaScript or TypeScript config, so it can't report one.
    It walks on up, and a parent folder's config loads in its place.
  - Reporters. They load outside the config loader, in `packages/cspell/src/lint/lint.ts`:
    `cfg.options.reporter ?? configInfo.config.reporters`. That's the `--config` files, or the config the root search
    finds. Configs found near each file never add reporters, and neither does the user's global config.
- cspell loads `cspell-default.json` from `@cspell/cspell-bundled-dicts`, which imports `cspell-default.config.js`.
- cspell already follows the order of precedence. `--root` overrides `CSPELL_ROOT`. `--config` overrides
  `CSPELL_CONFIG_PATH`. `--follow-symlinks` and `--glob-symlinks` override their environment variables, which have no
  config setting. `CSPELL_DEFAULT_CONFIG_PATH` is read only when no config is found.
- The trust level changes a file's result, so it joins the lint cache's context tag, as `legacyGlobBehavior` does
  (`cacheFingerprint.ts`).
- The [config loader split](../config-loader-split/README.md) moves reading and trust out of the loader in its paths
  phase 5.

### How dictionaries are found

What it does today, checked 2026-12-23:

- The search for `@cspell/cspell-bundled-dicts` starts from cspell-lib's own location.
- The dictionaries it lists are looked up from that package, not from where cspell runs. When cspell is installed
  somewhere else, such as globally, a newer copy in the project's `node_modules` isn't used just because it's there.
  When npm installs cspell in the project, the two can share one copy, so a newer version is used if it fits the
  version range that the package asks for.
- When a project's config imports a dictionary, the project's copy is found first, then the one installed with cspell.
  The imported copy replaces the default dictionary with the same name.

Still to find out: whether the default dictionaries were ever looked up from where cspell runs.

What it could do instead. None of this is decided, and each change is a choice of its own, made by what it does at each
trust level:

- cspell-lib looks for `@cspell/cspell-bundled-dicts` from its own location, takes the nearest one, and looks nowhere
  else.
- That package is a list of the dictionaries to load. Newer versions of them can be installed where cspell runs, which
  can be far from where cspell is installed. The idea is to load the newest version, not only the one installed with
  cspell.
- The search for these local copies has to be explicit for each trust level.

### Existing behavior that changes

- v10, with no level set: nothing.
- v11, with no level set, because the default becomes `low`. This covers the command line, and API callers that pass no
  level, such as cspell-action:
  - a JavaScript or TypeScript config that cspell finds doesn't run, and the skip is reported;
  - a found config that imports a JavaScript or TypeScript file gives an import error. In the startup config, `lint`
    stops on it before checking any file, with exit code 1, as for an import that can't be found;
  - the config search goes on past a skipped config, so another one in the same folder, or in a parent folder, can apply
    in its place;
  - a JavaScript or TypeScript file that the user's global config imports gives an import error. Files are still
    checked, and the exit code is 1;
  - a reporter listed in a config that cspell finds doesn't load;
  - a found config that sets `usePnP` doesn't load Yarn Plug'n'Play files, so an import that needs them gives an import
    error;
  - a config that uses `${env:NAME}` in a path is rejected.
- Everything else stays as it is, such as the order of the config search, the exit codes, and what happens to a path
  that isn't found.

### Who it affects

- People running the CLI, locally and in CI: opt-in in v10.
- Config authors: at low, a JavaScript or TypeScript config runs only when it's named on the command line, or imported
  by a named config. JSON, YAML, and TOML configs work as before, unless they use `${env:NAME}`, or cspell finds them
  and they import a JavaScript or TypeScript file.
- Config authors: at low, `${env:NAME}` isn't replaced in any config, and a config that uses it is rejected. They need
  full trust, or a JavaScript config named on the command line. The placeholder isn't documented, so few configs should
  use it.
- cspell-action: it calls the lint API, not the CLI. Unless it passes a level, it gets the command line's default, so
  `low` in v11.
- cspell-lib users, the VS Code extension (it has its own workspace trust), and the ESLint plugin: unchanged.

### Out of scope (draft)

- Trusted locations by glob. The `WorkspaceTrustSettings` type in cspell-types exists, but nothing reads it.
- Other permissions, such as which files a config may read, or remote URLs.
