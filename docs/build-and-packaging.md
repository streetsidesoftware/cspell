# Build and packaging

An overview of how the monorepo is laid out, built, and tested. The details are in the code: in the scripts, the
workflows, and the config files. For config options and CLI flags, see
[Config options and CLI flags](./config-and-cli.md). For publishing, see [Releasing](./releasing.md).

## Workspace layout

This is a pnpm workspace (`pnpm-workspace.yaml`). The main directories:

| Directory                    | What it is                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/*`                 | The published packages: `cspell` (the CLI), `cspell-lib`, `cspell-types`, ...                  |
| `@internal/tsdown`           | Shared tsdown build config.                                                                    |
| `@internal/test-http-server` | An HTTP server for tests, so they need no internet.                                            |
| `scripts`                    | Repo scripts: schema build, release notes, prerelease mode.                                    |
| `test-packages/*/*`          | Packages that test the published packages as a consumer would.                                 |
| `test-fixtures`, `fixtures`  | Test data. Misspellings in them are deliberate.                                                |
| `integration-tests`          | Runs cspell against real repositories. Needs network.                                          |
| `examples`                   | Example configs and files. Misspellings in them are deliberate.                                |
| `rfc`, `rfc/drafts`          | Design proposals. Some are workspace packages. See [Designing a feature](./feature-design.md). |
| `website`                    | The Docusaurus site at https://cspell.org, for people who use cspell.                          |
| `tools/perf-chart`           | Generates performance charts from cspell performance data. Not published.                      |

## How it's built and tested

- **Node.js:** the current LTS release is suggested.
- **pnpm** installs the dependencies and runs the scripts. A new dependency version must reach a minimum age before pnpm
  installs it.
- **Builds** use tsdown for bundles and type declarations, and `tsc`.
- **Tests** use vitest, next to the source (`foo.test.ts` next to `foo.ts`).
- **Lint** is ESLint plus Prettier. **Spelling** is checked with cspell itself.
- **lerna-lite** is only used by the release workflows. Never run it locally.
- **Windows:** CI runs there too. Use `node:path` and URL helpers, and never join paths with string separators.
- **The browser:** `cspell-trie-lib` and `cspell-dictionary` must work there, so their code and dependencies can't use
  Node.js. ESLint and their test packages check it.

## Commands

```sh
pnpm ibt                                   # install, build, test
pnpm run build                             # build everything; always before testing
pnpm test
pnpm --filter cspell test                  # one package's tests
pnpm --filter cspell exec vitest run src/options.test.ts   # one test file
pnpm --filter cspell... run build          # a package and its dependencies
pnpm run build:prod                        # skip test-packages
node ./bin.mjs lint <files>                # run the CLI from the repo
pnpm run test:update-snapshots             # update snapshots, after a build
pnpm run test:yarn                         # install and test the Yarn projects (needs network and Corepack)
```

`pnpm run test-integrations` clones real repositories and needs network. CI runs it; run it locally only when you need
to.

## Generated files

Never edit a generated file by hand. Change its source, then run `pnpm run build`, or let a workflow regenerate it after
the merge. Some generated files say so at the top, but most don't.

- Update snapshots with `pnpm run test:update-snapshots`.
- In a README, the text between `@@inject` markers is generated.
- The sponsor and footer text in `static/` is copied from another repository. A change made here is overwritten.

`pnpm run build` should leave `git status` clean unless you changed the source of a generated file. If it doesn't,
commit the regenerated file by path: CI fails when a build changes a committed file. If the output changes on every
build, stop and report it.

### The `api/` files

Some packages commit the type declarations of their public API in `api/`, so that changes to it show up in review.

- After a build, read the diff of the `api/` file. Every new or changed type, class, or member should be one you meant
  to change. Internal types can leak in through the parameters or return type of a public method.
- Don't expose a class when an interface would do, whether through `index.ts` or through a public signature. Keep the
  class internal and have it implement the interface.

## Bundled dictionaries

The word lists live in [cspell-dicts](https://github.com/streetsidesoftware/cspell-dicts), not in this repo.
`packages/cspell-bundled-dicts` depends on them and imports them in `cspell-default.config.ts`.

- **Updates** are automatic: a workflow opens a PR when there are new versions.
- **Adding a dictionary to the bundle:**
  1. Add the `@cspell/dict-*` package to `packages/cspell-bundled-dicts/package.json`.
  1. Add its `cspell-ext.json` to `import` in `cspell-default.config.ts`, then `pnpm run build`.
  1. If it's for a new language, add the file type to `packages/cspell-filetypes/src/definitions.ts`.
  1. Update snapshots.

## Adding a package

Copy a recent small package, such as `packages/cspell-performance-monitor`. Then:

1. Set `version` to the one in `lerna.json`, and `private: true` if the package shouldn't be published.
1. Write its `README.md` for someone installing the package from npm, with absolute `https://` links.
1. Empty its `CHANGELOG.md`, except for the header. The release notes add to it.
1. Add its folder to `cspell.code-workspace`.
1. If it's public, import it in a `no-node.mts`. See `test-packages/check-no-node-types.mjs`.
1. Run `node ./scripts/fix-package-json.mts`, which fills in the `package.json` fields the repo manages.
1. If it's public, run `node ./scripts/create-package-labels.mts`, which creates its issue label on GitHub.

Before the first release that includes a new public package, a maintainer has to publish it once by hand. The steps are
at the top of `.github/workflows/publish.yml`.

## CI

The workflows are in `.github/workflows/`, and the setup steps they share are in `.github/actions/`. Some workflows open
PRs to update dependencies, dictionaries, and generated files. For the release workflows, see
[Releasing](./releasing.md).

When adding or changing a workflow:

- Pick the setup action that fits. `setup` also installs the dependencies. For the others, the `description` says
  when to use it.
- Add `workflow_dispatch` when possible, so it can be run by hand.
- Add `workflow_call` only to a new workflow, and only if it has no `concurrency` section: in a called workflow,
  `github.workflow` is the caller's name, so the groups can collide. Don't add it to existing workflows.
