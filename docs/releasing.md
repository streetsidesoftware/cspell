# Releasing

How cspell gets versioned and published to npm. PR titles and labels drive it, and the workflows do the rest. Nobody
runs `lerna` or edits a `version` field by hand.

## Who reads the release notes

People who use the cspell command-line tool, its config, and the published packages. They skim for changes that affect
them. Anything only maintainers care about stays out: refactors, tooling, CI, tests, and this repo's own docs.

The release notes are built from merged PRs:

- each entry is the **PR title**,
- followed by the **PR body** in a collapsed `<details>` block, without its
  [Technical Details](./pull-requests.md#technical-details). If the body has a
  [`## Release Information` section](#correcting-the-text), only that section is published.

So both are written for that reader. See [Pull requests](./pull-requests.md) for how to write them.

## Titles, labels, and sections

The Release Drafter Labeler workflow (`release-drafter-labeler.yml`) labels a PR from its title. The label, not the
title, decides the section and the version bump. The rules are the `autolabeler` in `.github/release-drafter.yml`.
Which type to pick is in [Pull requests](./pull-requests.md#title).

| Title                                 | Label                                               | Section                                             | Bump  |
| ------------------------------------- | --------------------------------------------------- | --------------------------------------------------- | ----- |
| `feat:`                               | `feature`                                           | Features                                            | minor |
| `fix:`                                | `fix`                                               | Fixes                                               | patch |
| `revert: feat:`, `Revert "fix: …"`, … | `fix`                                               | Fixes                                               | patch |
| any `type!:` or `type(<scope>)!:`     | `breaking`, plus `feature` or `fix` for those types | **BREAKING**, and Features or Fixes for those types | major |
| `docs:`                               | `documentation`                                     | not in the release notes                            | none  |
| `website:`                            | `Website`                                           | not in the release notes                            | none  |
| `refactor:`, `dev:`                   | `refactor`                                          | not in the release notes                            | none  |
| `chore:`, `ci:`                       | `chore`                                             | not in the release notes                            | none  |
| `test:`                               | `test`                                              | not in the release notes                            | none  |
| title contains `Update Dictionaries`  | `Update Dictionaries`                               | Dictionary Updates                                  | patch |
| anything else, such as `perf:`        | none                                                | not in the release notes                            | none  |

- Labels come from the title only. A PR is left out if any of its labels is excluded, so a rule based on changed files
  could hide a `feat:` PR that also updates the website.
- A PR with no label is left out: `include-labels` is an allowlist.
- When a PR's description contains an HTML comment (`<!--`), the Detect Hidden Comments workflow
  (`detect-hidden-comments.yml`) labels it `Warning: Hidden Comments` and fails its check. The check reruns when the
  description is edited. It only looks for HTML comments, so a passing check doesn't mean the description has no hidden
  text. What PR authors need to know is in [Pull requests](./pull-requests.md#every-pr).
- The workflow runs `scripts/detect-html-comments.mts`, which reads a file or stdin and reports each comment's location.
  The only exception is a well-formed fenced code block, so a cspell directive shown in one isn't reported; a comment in
  inline code is. It exits 0 if there are none, 2 if it finds any, and 1 on an error. `--show` also prints the hidden
  text.
- The check fails closed: if the description can't be read or checked, the PR is labelled and the check fails, asking a
  maintainer to review the description.
- A revert is published only when it undoes a published type: `feat` or `fix`. Any other revert gets no label.
- A breaking change is always published, except `chore!:`, `ci!:`, `test!:`, `docs!:`, and `website!:`: their own
  labels are excluded. An excluded PR doesn't count toward the version bump either.
- The labeler runs when a PR is opened, reopened, or gets a new commit. Renaming a PR doesn't change its label: fix the
  label by hand.
- The `labels.yml` workflow removes `fix` from a PR labelled `Update Dictionaries`, so dictionary updates appear once.

### Tool attribution

The `replacers` in `.github/release-drafter.yml` remove tool attribution from the release body, and so from the
`CHANGELOG.md` files. Each is removed only on a line of its own:

- "Generated with [Tool](https://…)", with an optional emoji
- "\_Generated by [Tool](https://…)\_", and a `---` line directly above it
- a bare Claude Code session link, `https://claude.ai/code/session_…`

Leave them out of PR bodies anyway.

### Changing the rules

After editing `.github/release-drafter.yml`, run:

```sh
node ./scripts/check-release-drafter.mts
```

It checks sample titles against the labels, what gets published, and what the replacers keep and remove. The Check
Release Drafter Config workflow runs it on PRs that change those files. It copies how release-drafter parses patterns,
and has a simplified version of how it finds sections, so recheck it when release-drafter is upgraded.

## The flow

### 1. Every merge to `main` updates the draft

The Release Drafter workflow (`release-drafter.yml`) runs on every push to `main`:

1. It rebuilds the draft GitHub release from the PRs merged since the last release, reading each PR's current title,
   body, and labels.
1. It runs `scripts/gen-release.mts`, which writes the release notes into `CHANGELOG.md` and
   `packages/cspell/CHANGELOG.md`, the entry titles without their bodies into the other `packages/*/CHANGELOG.md`
   files, and the version into `.release.json`.
1. It opens or updates the `chore: Prepare Release vX.Y.Z (auto-deploy)` PR from the `release-draft` branch.

### 2. Merging the Prepare Release PR publishes

When the `chore: Prepare Release … (auto-deploy)` commit lands on `main`, the same workflow calls
`build-version-release.yml`, which:

1. runs `lerna version` with the version from `.release.json`, and pushes the version commit and the `vX.Y.Z` tag,
1. publishes the draft GitHub release.

The tag push starts `publish.yml`, which runs `lerna publish from-package`. A version containing `alpha` is published
with the `next` dist-tag.

Never edit the `release-draft` branch, the Prepare Release PR, `.release.json`, or the `CHANGELOG.md` files: every run
regenerates them.

## Prerelease mode

The Set Prerelease workflow (`set-release-mode.yml`) sets `prerelease` and `prerelease-identifier` in
`.github/release-drafter.yml`. It opens a `` chore: Set Prerelease Mode to `true` `` PR (or `false`) from the
`update-prerelease-mode` branch. While it's on, versions look like `10.3.4-alpha.0`.

## Fixing a release notes entry

If a merged PR has the wrong title, label, or body, fix the merged PR. The next run picks it up.

1. Edit the PR's title on GitHub, or [correct the text](#correcting-the-text).
1. If the section should change, change the label to match the title. Renaming doesn't relabel.
1. Run the Release Drafter workflow by hand: `gh workflow run release-drafter.yml`.

This only works until the Prepare Release PR that contains the entry is merged. After that, the release is published.

### Correcting the text

Keep the original body, so the PR still shows what was merged and why. Add two sections at the end:

```markdown
## Release Notes Edit

<why the text was changed, with a link to the PR that made it necessary>

## Release Information

<the text to publish>
```

- Write the text by the rules in [Pull requests](./pull-requests.md#a-pr-in-the-release-notes). Don't copy the body
  without judging what belongs. Keep the examples that still match the release: they show what changed. Don't shorten
  an entry only because it's long.
- Only the content of `## Release Information` is published, without any Technical Details block in it.
- Use `###` or lower for headings inside it, such as `### Feature`. A `##` heading ends the section.
- Use exactly this heading. With any other, the whole body is published.

<!---
    cspell:ignore autolabeler
-->
