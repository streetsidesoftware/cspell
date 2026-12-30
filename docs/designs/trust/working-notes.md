# Trust: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design is agreed.
- The trust level is built and merged, except for the Plug'n'Play rule. It ships with v10.8.0:
  - `--no-env-substitution`: [#9883](https://github.com/streetsidesoftware/cspell/pull/9883).
  - `--trust-level`, `CSPELL_TRUST_LEVEL`, and `trustLevel`:
    [#9899](https://github.com/streetsidesoftware/cspell/pull/9899).
  - Reporters at `zero`: [#9935](https://github.com/streetsidesoftware/cspell/pull/9935).
- Reporting skipped config files and the v11 default are left. Nobody is building them yet.

## To do

- [ ] Below `full`, stop when Yarn Plug'n'Play is active, and never load its file. It ships with v10.8.0. The merged
      code doesn't stop yet, and loads the file for a specified config at `low`. See
      [Yarn Plug'n'Play](#yarn-plugnplay).
- [ ] Report skipped config files, before v11. How cspell-lib tells cspell what it skipped needs its own discussion.
- [ ] v11: the default becomes `low`. It's a breaking change, in its own PR.
- [ ] Keep track of how dictionaries are found, because it affects the trust levels. See
      [How dictionaries are found](#how-dictionaries-are-found).

## Open questions

- In v11, `yarn cspell` stops in every project that uses Plug'n'Play until the user adds `--trust-level full`. So
  does `yarn dlx cspell`, even in a project that doesn't use Yarn. Is that what we want there? Settle it with the v11
  change.
- Were the default dictionaries ever looked up from where cspell runs?
- If config files get a trust setting later: when config settings merge, which file's setting takes precedence? People
  will want trust settings in their own config, the one they use. Other people's files are the hard part.

## Decisions

- The switch between trusted and untrusted is the one cspell-lib already had. Each request has its own config loader. At
  `low`, the loader is trusted only while the specified configs load. Below `full`, it's untrusted for everything else.
- The user's global config gets no special code.
- The trust level is part of the lint cache's key, because it can change a file's result.
- The type of the API option is `ConfigTrustLevel`. cspell-types already exports a `TrustLevel` with the values
  `trusted` and `untrusted`, which nothing reads. It stays as it is.
- `init` and `link` don't take the flag. `link` reads only files that the user specifies or has linked.

## Notes

### Edge cases

- At `zero`, a JavaScript file specified by `CSPELL_DEFAULT_CONFIG_PATH` is ignored, not an error. That variable's file
  is ignored whenever it can't be read.
- Configs found near each file never add reporters, and neither does the user's global config. Only the config loaded at
  startup does.
- `cspell link add <file>.js` still works below `full`, and `lint` then reports the import as an error.

### Yarn Plug'n'Play

- `process.versions.pnp` is set while Plug'n'Play is active, and undefined otherwise. Tested with a `.pnp.cjs` that Yarn
  wrote, loaded before the program started and while it ran.
- Look at it when the request starts, and again once the specified configs are loaded. The `test-yarn-med` project has a
  JavaScript config that activates Plug'n'Play itself.
- `test-packages/yarn/yarn2` has real projects to test with, after `pnpm run setup-yarn`.

### How dictionaries are found

Checked 2026-12-23:

- The search for `@cspell/cspell-bundled-dicts` starts from cspell-lib's own location.
- The dictionaries it lists are looked up from that package, not from where cspell runs. When cspell is installed
  somewhere else, such as globally, a newer copy in the project's `node_modules` isn't used just because it's there.
  When npm installs cspell in the project, the two can share one copy, so a newer version is used if it fits the
  version range that the package asks for.
- When a project's config imports a dictionary, the project's copy is found first, then the one installed with cspell.
  The imported copy replaces the default dictionary with the same name.

### What changes in v11

With no level set, on the command line and for API callers such as cspell-action:

- A JavaScript or TypeScript config that cspell finds doesn't run. The search goes on past it, so another config in the
  same folder, or in a parent folder, can apply in its place.
- A found config that imports a JavaScript or TypeScript file gives an import error. In the startup config, `lint`
  stops on it before checking any file, with exit code 1, as for an import that can't be found.
- A JavaScript or TypeScript file that the user's global config imports gives an import error. Files are still checked,
  and the exit code is 1.
- A reporter listed in a config that cspell finds doesn't load.
- A project that uses Yarn Plug'n'Play gets an error, before any file is checked, when cspell is started through Yarn.
  Started another way, an import that needs Plug'n'Play is an error.
- A config that uses `${env:NAME}` in a path is rejected.

cspell-lib users, the VS Code extension, and the ESLint plugin don't change.

### Out of scope

- Trusted locations by glob. The `WorkspaceTrustSettings` type in cspell-types exists, but nothing reads it.
- Other permissions, such as which files a config may read, or remote URLs.
