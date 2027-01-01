# Build and packaging

How the monorepo is laid out, built, tested, and checked, and which files are generated. For config options and CLI
flags, see [Config options and CLI flags](./config-and-cli.md). For publishing, see [Releasing](./releasing.md).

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

## Tooling

- **Node.js:** the current LTS release is suggested.
- **pnpm**, pinned by `packageManager`. New dependency versions must reach a minimum age before pnpm installs them:
  see `minimumReleaseAge` in `pnpm-workspace.yaml`.
- **Builds** use tsdown for bundles and type declarations, and `tsc`.
- **Tests** use vitest, next to the source (`foo.test.ts` next to `foo.ts`). It's the only test runner.
  - The root `test` also runs `test-schema` last, which validates `cspell.schema.json`.
  - The Yarn test projects (`test-packages/yarn/yarn2` and `examples/yarn`) aren't installed by `pnpm install`.
    `pnpm run test:yarn` installs them with Yarn and runs their tests. The `cspell-lib` tests that load them run only
    when `CSPELL_TEST_YARN` is set; run `pnpm run setup-yarn` first. CI does both.
  - The Yarn scripts need Corepack: `npm i -g corepack`.
- **Lint** is ESLint plus Prettier.
  - `pnpm run lint` fixes what it can and writes the fixes.
  - `pnpm run lint-ci` only checks.
  - On a PR, the autofix.ci workflow (`autofix.yml`) runs `pnpm run lint` and pushes the fixes to the PR.
- **Spelling** is checked with cspell itself: `pnpm run check-spelling`.
- **lerna-lite** is only used by the release workflows. Never run it locally.

### Compiler settings that catch people out

The settings live in `tsconfig.json`. `tsconfig.base.json` extends it, not the other way round.

- `moduleResolution: node16`: relative imports need an explicit `.js` extension.
- `isolatedDeclarations`: every exported symbol needs an explicit type annotation.
- `exactOptionalPropertyTypes`: `{ x?: string }` doesn't accept an explicit `undefined`.
- `skipLibCheck`: `false`, set in the root `tsconfig.json`, so dependencies' type declarations are checked too. A few
  projects set `true` because a third-party package ships declarations with errors, each with a comment naming it.
  Don't turn it on anywhere else without that reason.
- `types: ["node"]`: the source can use Node.js types, but the published type declarations must not, because users may
  not have `@types/node`. Keep `Buffer`, `NodeJS.*`, and `node:*` types out of exported signatures; declare a local type
  with the same shape instead. The build checks this: each public package is imported by a `no-node.mts` in a test
  package, which `test-packages/check-no-node-types.mjs` type-checks without Node.js types. A new public package, or a
  new entry point, needs an import there too.

### Cross-platform

CI runs on Windows. Use `node:path` and URL helpers. Never join paths with string separators.

### Packages that run in the browser

The packages `cspell-trie-lib` and `cspell-dictionary` must work in the browser, so their code and dependencies can't
use Node.js. They keep a dictionary's source as it was given, such as a URL. Showing a source as a file path is up to
`cspell-lib`, which runs on Node.js.

- ESLint reports Node.js imports and globals in their source, outside tests and perf files.
- The build bundles each one for the browser in its test package, and fails on any Node.js import, including one in
  a dependency.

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
pnpm run test:yarn                         # install and test the Yarn projects (needs network)
```

`pnpm run test-integrations` clones real repositories and needs network. CI runs it; run it locally only when you need
to.

## Generated files

Never edit these by hand. Change the source and regenerate, or let the workflow do it.

| File                                                                                | Source                                      | Regenerated by                                                                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `cspell.schema.json`, `packages/cspell-types/cspell.schema.json`                    | `packages/cspell-types/src/`                | `pnpm run update-schema` (or `pnpm run build`)                                                         |
| `packages/*/api/`                                                                   | the package's public API                    | `pnpm run build` (tsdown)                                                                              |
| `packages/cspell-bundled-dicts/cspell-default.config.js`                            | `cspell-default.config.ts`                  | `pnpm run build`                                                                                       |
| `packages/cspell/compatibility.json`                                                | `packages/cspell/package.json`              | `pnpm run build`                                                                                       |
| `__snapshots__/`                                                                    | the tests                                   | `pnpm run test:update-snapshots`                                                                       |
| Injected regions of `README.md`, `packages/*/README.md`, `website/src/**/*.md`      | `@@inject` sources, such as `static/*.md`   | `pnpm run build:readme`, and the Update README workflow after every merge to `main`                    |
| `static/sponsor.md`, `static/sponsor-pub.md`, `static/footer.md`                    | `streetsidesoftware/.github` repository     | The Sync Shared Files workflow (`sync-shared-files.yml`), weekly                                       |
| `website/static/img/sponsor/`                                                       | `streetsidesoftware.github.io` repository   | The Sync Shared Files workflow (`sync-shared-files.yml`), weekly                                       |
| `packages/cspell/static/help-*.txt`                                                 | `cspell lint --help`, `cspell trace --help` | `pnpm run build:readme`                                                                                |
| `website/docs/Configuration/auto_properties.md`, `website/src/components/help-*.md` | `cspell-types`, the CLI                     | The Build Docs workflow (`update-docs.yml`) after a `cspell-types` change lands on `main`              |
| `website/src/snippets/`                                                             | [`website/_snippets/`](#website-snippets)   | The Build Docs workflow, weekly and after a `_snippets` or `compatibility.json` change lands on `main` |
| `CHANGELOG.md`, `packages/*/CHANGELOG.md`, `.release.json`                          | merged PRs                                  | The Release Drafter workflow. See [Releasing](./releasing.md).                                         |
| `version` in `package.json` files and `lerna.json`                                  | `.release.json`                             | The release workflow                                                                                   |
| `pnpm-lock.yaml`                                                                    | `package.json` files                        | `pnpm install`                                                                                         |
| `perf-report.md`, integration test snapshots                                        | integration test runs                       | Workflow bots                                                                                          |

`website/docs/api/` is also generated, by `pnpm run build-cspell-types-docs`, but it's ignored by git and Prettier.

`pnpm run build` should leave `git status` clean unless you changed a source of one of these files. If it doesn't,
commit the regenerated file by path. If the output changes on every build, stop and report it.

### The `api/` files

The `api/` files are committed so that changes to a package's public API show up in review.

- After a build, read the diff of the `api/` file. Every new or changed type, class, or member should be one you meant
  to change. Internal types can leak in through the parameters or return type of a public method.
- Don't expose a class when an interface would do, whether through `index.ts` or through a public signature. Keep the
  class internal and have it implement the interface.

### Website snippets

A snippet is a piece of Markdown that a website page includes, generated from sources that change on their own, such
as another repository's release version.

- Each snippet's source is a Markdown file in `website/_snippets/`. It uses `@@inject` directives to pull in content:
  a template next to it, a file from another repository, or values such as `{@ pkg.version @}` from a URL.
- A file from another repository comes from its latest release, such as cspell-action's `latest` tag, not from its
  default branch. That way an example and the version it shows come from the same release.
- A file elsewhere in this repository is read by its relative path. Outside `website/_snippets/`, `gen-snippets`
  may read only `packages/cspell`, through `--allow-outside-root`.
- `pnpm run gen-snippets` in `website` writes the result to the same path under `website/src/snippets/`, with the
  directives removed. The website's `gen-docs` runs it.
- A page includes a snippet with an MDX import, such as
  `import CspellActionUsage from '@site/src/snippets/cspell-action/usage.md';`, then `<CspellActionUsage />`.

Directives stay out of the pages because MDX parses them only through Docusaurus's MDX 1 compatibility mode.

## If you change X, also do Y

| Change                                        | Also required                                                                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A config option in `cspell-types`             | Follow [Config options](./config-and-cli.md#config-options). `pnpm test` fails until the schema is rebuilt.                                    |
| A CLI flag or CLI output in `packages/cspell` | Follow [CLI flags](./config-and-cli.md#cli-flags). Update snapshots.                                                                           |
| How `cspell-lib` checks text                  | Expect snapshot changes across packages. Update them with `pnpm run test:update-snapshots`, and review the diff.                               |
| A package's public API                        | `pnpm run build`, then review and commit its [`api/` file](#the-api-files), if any. Add [doc comments](./writing-comments.md#public-comments). |
| Bundled dictionaries                          | See [Bundled dictionaries](#bundled-dictionaries).                                                                                             |
| `.github/release-drafter.yml`                 | `node ./scripts/check-release-drafter.mts`. See [Releasing](./releasing.md#changing-the-rules).                                                |
| `.github/FUNDING.yml`                         | `node ./scripts/fix-package-json.mts`, which copies the links into each published package's `funding` field.                                   |

## Bundled dictionaries

The word lists live in [cspell-dicts](https://github.com/streetsidesoftware/cspell-dicts), not in this repo.
`packages/cspell-bundled-dicts` depends on them and imports them in `cspell-default.config.ts`.

- **Updates** are automatic. The Update Dictionaries workflow (`update-dictionaries.yml`) runs daily, runs
  `pnpm run update-dictionary-packages`, and opens a `fix: Workflow Bot -- Update Dictionaries (main)` PR.
- **Adding a dictionary to the bundle:**
  1. Add the `@cspell/dict-*` package to `packages/cspell-bundled-dicts/package.json`.
  1. Add its `cspell-ext.json` to `import` in `cspell-default.config.ts`, then `pnpm run build`.
  1. If it's for a new language, add the file type to `packages/cspell-filetypes/src/definitions.ts`.
  1. Update snapshots.

## Adding a package

Copy the shape of a recent small package, such as `packages/cspell-performance-monitor`:

- `package.json`:
  - `name`, `description`, `keywords`, `homepage`, `repository.directory`
  - `publishConfig` with `access: public` and `provenance: true`
  - `type: module`, `exports`, `files`
  - `engines.node` matching the root
  - `build`, `clean`, `test`, and `coverage` scripts
- `tsconfig.json` extending `../../tsconfig.esm.json`, and `tsdown.config.ts` using `@internal/tsdown`.
- `README.md`, written for someone installing the package from npm, with absolute `https://` links.
- `LICENSE`, and a `CHANGELOG.md` with the standard header, so the release notes can add to it.
- A folder entry in `cspell.code-workspace`.

`packages/*` is already in `pnpm-workspace.yaml` and `lerna.json`. Set `version` to the current version in
`lerna.json`, and `private: true` if it shouldn't be published.

Then fill in the fields the repo manages, and create the package's issue label. The label is the package's directory
name, and `bugs` links to its open issues.

```sh
node ./scripts/fix-package-json.mts      # sets repository, homepage, and (if published) bugs and funding; sorts fields
node ./scripts/create-package-labels.mts # creates missing package labels on GitHub
```

The Lint workflow runs `node ./scripts/fix-package-json.mts --dry-run`, and fails if a `package.json` needs fixing. It
doesn't check GitHub, so it can't tell whether the label exists: run `create-package-labels.mts` for every new package.

Packages are published with npm [trusted publishing](https://docs.npmjs.com/trusted-publishers), not a token. npm only
accepts a trusted publisher for a package that already exists. Before the first release that includes a new public
package, a maintainer has to:

1. Publish a first version by hand. Set `version` lower than the one in `lerna.json`, run this command, then set
   `version` back. The flags are needed because provenance only works in CI, and the changed `version` isn't committed.

   ```sh
   pnpm publish --provenance=false --no-git-checks
   ```

1. Add the trusted publisher on npm: the repository `streetsidesoftware/cspell` and the workflow `publish.yml`, with
   `npm publish` allowed. Do this at most two days before the release. npm expires a new trusted publisher that hasn't
   published by then.

## CI

The main workflows in `.github/workflows/`:

- `test.yml`: build and test on each supported Node.js version, and on Windows. It runs when source files change.
- `lint.yml`: ESLint and Prettier. `autofix.yml`: pushes lint fixes to PRs.
- `cspell-action.yml`, `cspell-cli.yml`: check this repo's spelling with the published cspell-action and cspell CLI.
- `integration-test.yml`, `smoke-test.yml`, `coverage.yml`.
- `website-*.yml`, `lint-docs.yml`, `test-build-docs.yml`: the website.
- Bots that open PRs: `update-dictionaries.yml`, `update-dependencies.yml`, `update-pnpm.yml`, `update-readme.yml`,
  `update-docs.yml`, `update-integration-repositories.yml`, `sync-shared-files.yml`.
- Releases: see [Releasing](./releasing.md).

When adding or changing a workflow:

- Set up Node and pnpm with `.github/actions/setup-node`, the same setup that publishing uses. Jobs that run many
  times per PR, like the integration tests, use `.github/actions/setup-pnpm` (`pnpm/setup`) instead. Its Node has no
  npm, npx, or Corepack. Only one of those jobs should save the pnpm store (`save-cache`), or each job saves its own
  copy and fills the cache.
- A job that runs Yarn sets up Node with `.github/actions/setup-node` and adds `.github/actions/setup-corepack` before
  that step.
- Add `workflow_dispatch` when possible, so it can be run by hand.
- Add `workflow_call` only to a new workflow, and only if it has no `concurrency` section: in a called workflow,
  `github.workflow` is the caller's name, so the groups can collide. Don't add it to existing workflows.
