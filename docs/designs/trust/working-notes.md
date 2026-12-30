# Trust: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design is agreed, except for Yarn Plug'n'Play.
- The trust level is built and merged, and ships with v10.8.0:
  - `--no-env-substitution`: [#9883](https://github.com/streetsidesoftware/cspell/pull/9883).
  - `--trust-level`, `CSPELL_TRUST_LEVEL`, and `trustLevel`:
    [#9899](https://github.com/streetsidesoftware/cspell/pull/9899).
  - Reporters at `zero`: [#9935](https://github.com/streetsidesoftware/cspell/pull/9935).
- Reporting skipped config files and the v11 default are left. Nobody is building them yet.

## To do

- [ ] Settle how Yarn Plug'n'Play works below `full`. See [Yarn Plug'n'Play](#yarn-plugnplay).
      [#9963](https://github.com/streetsidesoftware/cspell/pull/9963) builds one of the approaches, and waits for this.
- [ ] Report skipped config files, before v11. How cspell-lib tells cspell what it skipped needs its own discussion.
- [ ] v11: the default becomes `low`. It's a breaking change, in its own PR.
- [ ] Keep track of how dictionaries are found, because it affects the trust levels. See
      [How dictionaries are found](#how-dictionaries-are-found).

## Open questions

- From which categories may a search start at `low` and `zero`? The global folders and found configs are settled. See
  [Where modules are loaded from](./README.md#where-modules-are-loaded-from).
- Where does a search start for a config loaded from a URL? It has no folder of its own, so today the search starts from
  the current folder. Tested on 2026-12-30.
- What is each step of the package lookup for? Some projects may depend on one, such as pnpm projects or packages in a
  parent folder.
- What do the VS Code extension and the ESLint plugin do with Plug'n'Play? The extension's code was read, not run. The
  ESLint plugin is still to be looked at.
- How do real Yarn setups behave: workspaces with several packages, a project inside another one, and `yarn dlx`?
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
- The `test-yarn-med` project has a JavaScript config that activates Plug'n'Play itself.
- With Plug'n'Play, a search from an installed package's own folder also finds the packages in the project's
  `package.json`. Tested with `@cspell/eslint-plugin` in `test-eslint-plugin`.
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
- With pnpm, cspell-lib doesn't find every dictionary that ships with cspell, because the bundled dictionaries package
  depends on them, not cspell-lib. Tested on 2026-12-30 in this repo, with `@cspell/dict-software-terms`.

### One shared resolver

Agreed 2026-12-30. Everything in cspell that searches for a module uses one shared `FileResolver`, and the resolver holds
the "load modules from" list. With no list, it works as it does today.

- The config loader already has its own `FileResolver`, for imports and the default dictionaries.
- Reporters listed in a config don't use it yet. They call the shared `resolveFile` function.
- A reporter specified with `--reporter` doesn't use it yet. The CLI looks it up with `@cspell/dynamic-import`.

### What changes in v11

With no level set, on the command line and for API callers such as cspell-action:

- A JavaScript or TypeScript config that cspell finds doesn't run. The search goes on past it, so another config in the
  same folder, or in a parent folder, can apply in its place.
- A found config can't import a dictionary that is only in the checked project, unless cspell is installed there too.
- A found config that imports a JavaScript or TypeScript file gives an import error. In the startup config, `lint`
  stops on it before checking any file, with exit code 1, as for an import that can't be found.
- A JavaScript or TypeScript file that the user's global config imports gives an import error. Files are still checked,
  and the exit code is 1.
- A reporter listed in a config that cspell finds doesn't load.
- What happens in a Yarn Plug'n'Play project isn't settled yet.
- A config that uses `${env:NAME}` in a path is rejected.

cspell-lib users, the VS Code extension, and the ESLint plugin don't change.

### Out of scope

- Trusted locations by glob. The `WorkspaceTrustSettings` type in cspell-types exists, but nothing reads it.
- Other permissions, such as which files a config may read, or remote URLs.
