# Website

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

### Installation

```
$ pnpm i
```

### Local Development

```
$ pnpm start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

### Build

```
$ pnpm build:site
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

### Deployment

Deployment is handled by the [Deploy Website](../.github/workflows/deploy-website.yml) workflow.

### Scripts

- `pnpm gen-docs` -- Generate Markdown Documents from the Scheme.
- `pnpm gen-snippets` -- Generate the [snippets](#snippets). `gen-docs` runs it too.

### Snippets

A snippet is a piece of Markdown that a page includes, generated from sources that change on their own, such as another
repository's release version.

- Each snippet's source is a Markdown file in `_snippets/`. It uses `@@inject` directives to pull in content: a file from
  this repository or another one, or values such as `{@ pkg.version @}` from a JSON file.
- A file from another repository comes from its latest release, such as cspell-action's `latest` tag, not from its
  default branch. That way an example and the version it shows come from the same release.
- A file elsewhere in this repository is read by its relative path. Outside `_snippets/`, `gen-snippets` may read only
  `packages/cspell`, through `--allow-outside-root`.
- `pnpm gen-snippets` writes the result to the same path under `src/snippets/`, with the directives removed. Don't edit
  the files there. The [Build Docs](../.github/workflows/update-docs.yml) workflow regenerates them.
- A page includes a snippet with an MDX import, such as
  `import CspellActionUsage from '@site/src/snippets/cspell-action/usage.md';`, then `<CspellActionUsage />`.

Directives stay out of the pages because MDX parses them only through Docusaurus's MDX 1 compatibility mode.
