# Writing for users

These rules apply to everything people who use cspell read:

- `packages/*/README.md`, which are the npm pages, and the root `README.md`
- the website, `website/docs/`
- doc comments on config options and on public APIs: see [Writing comments](./writing-comments.md#public-comments)
- the titles and bodies of PRs that go into the release notes: see [Pull requests](./pull-requests.md)

Those readers are [users](./glossary.md#users): people who run cspell, write its config, or build on its packages.

`website/docs/` is for people who use cspell. `docs/` is for maintainers and contributors. Don't mix them.

- Write for someone using cspell, not for a contributor.
- Describe what cspell does. Don't address the reader: write "A glob on the command line is relative to the current
  folder", not "the folder you run `cspell` in". Instructions can still be imperative: "Use `--dot` to include files
  and folders whose names start with a dot." Doc comments follow [Voice](./writing-comments.md#voice).
- Describe how cspell is meant to work. When cspell does something else, that is a bug: open an issue for it, and don't
  document it as a rule.
- In examples, use names from real projects, such as `fixtures/` or `config/`, not placeholders such as `test/a.md` or
  `.x.md`.
- In README files, use absolute `https://` links: relative links break on npm. Website pages can link to each other
  with relative links.
- Don't start a sentence with a code span. Lead with a word: "Use `ignoreWords` to…".
- Label an example that is a whole file with its filename in bold, directly above the code block, for example
  **`cspell.config.yaml`**.
- Never edit between `@@inject` markers, or the generated website pages. See
  [Generated files](./build-and-packaging.md#generated-files).
- In a Markdown file with deliberate misspellings, list them in a `cspell:ignore` comment at the end of the file.

## Word choice

These also apply to comments, internal ones included, to the docs in `docs/`, and to the errors and warnings cspell
reports.

- For settings and features, write "enable" and "disable", and "enabled" and "disabled". Not "turn on" or "turn off",
  and not "on" or "off".
- When one value takes precedence over another, say what happens to the other one: "overrides", "replaces", or "is used
  instead of". Don't write "wins". For example: "A later definition replaces an earlier one with the same name."
- Use one term for one thing on a page or in a comment. A page that says "configuration file" doesn't also say
  "settings file".
- Name the exact file, folder, or setting a sentence is about: "In `ignorePaths`, `/fixtures` matches
  `fixtures/sample.md`", not "the glob matches the file in that folder".

## Messages

These apply to the errors and warnings cspell reports.

- Don't tell the reader how to use a product that cspell doesn't control, such as another tool's command-line flags.
  That product's options can change in any release, so the advice goes stale. The message also can't know how that
  product is run.
