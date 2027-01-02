# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## v10.2.0-alpha.0 (2026-08-28)

### Features

- feat: Add `--force-check` cli option (<a href="https://github.com/streetsidesoftware/cspell/pull/9080">#9080</a>)

### Fixes

- fix: Updated package.json exports (<a href="https://github.com/streetsidesoftware/cspell/pull/8965">#8965</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9067">#9067</a>)

## v10.2.0-alpha.1 (2026-08-28)

- No changes

## v10.2.0-alpha.2 (2026-08-28)

### Fixes

- fix(ci): push release tag with GitHub App token so publish.yml triggers (<a href="https://github.com/streetsidesoftware/cspell/pull/9097">#9097</a>)

## v10.2.0-alpha.3 (2026-08-29)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9102">#9102</a>)

## v10.2.0-alpha.4 (2026-08-30)

- No changes

## v10.2.0-alpha.5 (2026-08-30)

- No changes

## v10.2.0-alpha.6 (2026-08-30)

### Fixes

- fix: Reduce the size of cspell types when bundled (<a href="https://github.com/streetsidesoftware/cspell/pull/9119">#9119</a>)

## v10.2.0-alpha.7 (2026-08-30)

- No changes

## v10.3.0-alpha.0 (2026-09-04)

### Features

- feat: Add an option to set the kind of dictionary file (<a href="https://github.com/streetsidesoftware/cspell/pull/9178">#9178</a>)

### Fixes

- fix: Only hide code-like partial words (<a href="https://github.com/streetsidesoftware/cspell/pull/9163">#9163</a>)

### Documentation

- feat: Add an option to set the kind of dictionary file (<a href="https://github.com/streetsidesoftware/cspell/pull/9178">#9178</a>)

## v10.3.1-alpha.0 (2026-09-12)

### Fixes

- fix: CSpell-Tools support replacements (<a href="https://github.com/streetsidesoftware/cspell/pull/9205">#9205</a>)
- fix: Revert #9198 (<a href="https://github.com/streetsidesoftware/cspell/pull/9202">#9202</a>)

- fix: Add definitions for custom word breaks (<a href="https://github.com/streetsidesoftware/cspell/pull/9199">#9199</a>)
- fix: Split words on soft hyphens (<a href="https://github.com/streetsidesoftware/cspell/pull/9196">#9196</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9208">#9208</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9198">#9198</a>)

## v10.3.1-alpha.1 (2026-09-12)

### Fixes

- fix(cspell-tools): Support multiple replacements in a single entry (<a href="https://github.com/streetsidesoftware/cspell/pull/9212">#9212</a>)

## v10.3.2-alpha.0 (2026-09-13)

### Fixes

- fix: Add tags to ParsedText (<a href="https://github.com/streetsidesoftware/cspell/pull/9237">#9237</a>)

## v10.3.4-alpha.0 (2026-09-17)

### Fixes

- fix: Fix Sponsor cards on npmjs (<a href="https://github.com/streetsidesoftware/cspell/pull/9260">#9260</a>)

## v10.4.0-alpha.0 (2026-09-30)

### Features

- feat: Add `--glob-symlinks` to follow symbolic links when matching globs (<a href="https://github.com/streetsidesoftware/cspell/pull/9342">#9342</a>)

---

</details>

- feat: Respect `COLUMNS` for help and table width (<a href="https://github.com/streetsidesoftware/cspell/pull/9358">#9358</a>)
- feat: Add `--follow-symlinks` and skip files referenced by symbolic links (<a href="https://github.com/streetsidesoftware/cspell/pull/9340">#9340</a>)

---

</details>

- feat: `--must-find-files` fails when every file was skipped (<a href="https://github.com/streetsidesoftware/cspell/pull/9327">#9327</a>)

---

</details>

### Fixes

- fix: `@cspell/strong-weak-map` types compile with the `esnext` lib (<a href="https://github.com/streetsidesoftware/cspell/pull/9371">#9371</a>)
- fix: Published types no longer need `@types/node` (<a href="https://github.com/streetsidesoftware/cspell/pull/9359">#9359</a>)

---

</details>

- fix: Show the lint options in cspell --help (<a href="https://github.com/streetsidesoftware/cspell/pull/9362">#9362</a>)
- fix: Honor `--language-id` and `--locale` when deciding whether to check a file (<a href="https://github.com/streetsidesoftware/cspell/pull/9316">#9316</a>)

---

</details>

- fix(cspell-lib): Check remote documents by URI without passing their text (<a href="https://github.com/streetsidesoftware/cspell/pull/9343">#9343</a>)
- fix: Don't apply a repository's .gitignore to worktrees and submodules inside it (<a href="https://github.com/streetsidesoftware/cspell/pull/9341">#9341</a>)

---

</details>

## v10.4.0-alpha.1 (2026-09-30)

### Fixes

- fix: Deprecate `cspell-lib/rpc`; import from `@cspell/rpc` (<a href="https://github.com/streetsidesoftware/cspell/pull/9376">#9376</a>)

---

</details>

## v10.8.0 (2027-01-02)

### Features

- feat: Add `--trust-level` to choose which configuration code to use (<a href="https://github.com/streetsidesoftware/cspell/pull/9899">#9899</a>)
- feat: Use your own config loader to check documents with `cspell-lib` (<a href="https://github.com/streetsidesoftware/cspell/pull/9885">#9885</a>)

- feat: Add `--no-env-substitution` to `cspell lint` (<a href="https://github.com/streetsidesoftware/cspell/pull/9883">#9883</a>)
- feat: Add `--no-legacy-glob-behavior` to `cspell lint` (<a href="https://github.com/streetsidesoftware/cspell/pull/9847">#9847</a>)

- feat: Add `${root}` to globs and a `CSPELL_ROOT` environment variable (<a href="https://github.com/streetsidesoftware/cspell/pull/9791">#9791</a>)

### Fixes

- fix: Store files as given in `cspell-io`, without compressing by file name (<a href="https://github.com/streetsidesoftware/cspell/pull/10004">#10004</a>)
- fix: Explain an invalid `import` or `dictionaries` setting in `cspell init` (<a href="https://github.com/streetsidesoftware/cspell/pull/10003">#10003</a>)

- fix: Include the error's message in the JSON report (<a href="https://github.com/streetsidesoftware/cspell/pull/10002">#10002</a>)
- fix: Report problems with the config for the checked file in `cspell check` (<a href="https://github.com/streetsidesoftware/cspell/pull/9999">#9999</a>)

- fix: Show the whole error message for file names with a `%` (<a href="https://github.com/streetsidesoftware/cspell/pull/9996">#9996</a>)
- fix: Show "Configuration" once in config error messages (<a href="https://github.com/streetsidesoftware/cspell/pull/9862">#9862</a>)

- fix: Read and write `data:` URLs in the `cspell-io` virtual file system (<a href="https://github.com/streetsidesoftware/cspell/pull/9986">#9986</a>)
- fix: Deprecate older functions in `cspell-io` (<a href="https://github.com/streetsidesoftware/cspell/pull/9987">#9987</a>)

- fix: Read and write files with several encodings in `cspell-io` (<a href="https://github.com/streetsidesoftware/cspell/pull/9984">#9984</a>)
- fix: Do not reuse an old cached result for a changed file (<a href="https://github.com/streetsidesoftware/cspell/pull/9985">#9985</a>)

- fix: Decode and encode file resources in `cspell-io` (<a href="https://github.com/streetsidesoftware/cspell/pull/9981">#9981</a>)
- fix(cspell-io): Pass the abort signal through a redirect provider (<a href="https://github.com/streetsidesoftware/cspell/pull/9979">#9979</a>)

- fix: List the supported Deno and Bun versions (<a href="https://github.com/streetsidesoftware/cspell/pull/9969">#9969</a>)
- fix: Report a malformed config URL as a configuration error (<a href="https://github.com/streetsidesoftware/cspell/pull/9959">#9959</a>)

- fix: Let cspell run in prereleases of Node.js (<a href="https://github.com/streetsidesoftware/cspell/pull/9965">#9965</a>)
- fix: Let cspell run in Deno and Bun (<a href="https://github.com/streetsidesoftware/cspell/pull/9923">#9923</a>)

- fix: Use the reporters that come with CSpell at `--trust-level zero` (<a href="https://github.com/streetsidesoftware/cspell/pull/9935">#9935</a>)
- fix: Say "current directory", not "root folder", in help and docs (<a href="https://github.com/streetsidesoftware/cspell/pull/9949">#9949</a>)

- fix: Decompress files while reading them (<a href="https://github.com/streetsidesoftware/cspell/pull/9931">#9931</a>)
- fix: Detect UTF-16 and compressed word lists by content in `cspell-tools` (<a href="https://github.com/streetsidesoftware/cspell/pull/9930">#9930</a>)

- fix: Read UTF-16 word lists when loading or converting dictionaries (<a href="https://github.com/streetsidesoftware/cspell/pull/9929">#9929</a>)
- fix: Detect compressed dictionaries automatically, and report damaged ones (<a href="https://github.com/streetsidesoftware/cspell/pull/9926">#9926</a>)

- fix: Report a damaged compressed dictionary instead of crashing (<a href="https://github.com/streetsidesoftware/cspell/pull/9924">#9924</a>)
- fix: Keep emoji and accented letters whole when text is cut (<a href="https://github.com/streetsidesoftware/cspell/pull/9919">#9919</a>)

- fix: Normalize config loading across commands (<a href="https://github.com/streetsidesoftware/cspell/pull/9915">#9915</a>)
- fix: Make cache files smaller by sharing equal results (<a href="https://github.com/streetsidesoftware/cspell/pull/9912">#9912</a>)

- fix: Find every word in a compiled BTrie dictionary (<a href="https://github.com/streetsidesoftware/cspell/pull/9889">#9889</a>)
- fix: Always show `…` where colored text is cut (<a href="https://github.com/streetsidesoftware/cspell/pull/9910">#9910</a>)

- fix: Use `CSPELL_ROOT` the same way in all commands (<a href="https://github.com/streetsidesoftware/cspell/pull/9905">#9905</a>)
- fix: Get the default settings from a config loader in `cspell-lib` (<a href="https://github.com/streetsidesoftware/cspell/pull/9904">#9904</a>)

- fix: Show the correct time for each word in `cspell suggestions -vv` (<a href="https://github.com/streetsidesoftware/cspell/pull/9903">#9903</a>)
- fix: Load the config files separately for each API call (<a href="https://github.com/streetsidesoftware/cspell/pull/9902">#9902</a>)

- fix: Load the config files separately for each `lint` API call (<a href="https://github.com/streetsidesoftware/cspell/pull/9900">#9900</a>)
- fix: Load linked settings only when they are needed (<a href="https://github.com/streetsidesoftware/cspell/pull/9896">#9896</a>)

- fix: Accept exclusive stops in `searchForConfig` (<a href="https://github.com/streetsidesoftware/cspell/pull/9887">#9887</a>)
- fix: Report the legacy glob behavior warning through reporters (<a href="https://github.com/streetsidesoftware/cspell/pull/9850">#9850</a>)

- fix: Show a remote config file's URL in verbose output (<a href="https://github.com/streetsidesoftware/cspell/pull/9858">#9858</a>)
- fix: Report a broken config found by searching in `check`, `dictionaries`, `trace` and `suggest` (<a href="https://github.com/streetsidesoftware/cspell/pull/9814">#9814</a>)

- fix: Show `<file>` as the value of `--config` in the help (<a href="https://github.com/streetsidesoftware/cspell/pull/9849">#9849</a>)
- fix: Group the lint options under headings in --help (<a href="https://github.com/streetsidesoftware/cspell/pull/9848">#9848</a>)

- fix: Make `CSPELL_ROOT` set the glob root the same way as `--root` (<a href="https://github.com/streetsidesoftware/cspell/pull/9842">#9842</a>)
- fix: Resolve a relative `globRoot` in `.config` and `.vscode` from the config file's folder (<a href="https://github.com/streetsidesoftware/cspell/pull/9840">#9840</a>)

- fix: Resolve globs in a `.vscode` config file from the folder above it (<a href="https://github.com/streetsidesoftware/cspell/pull/9838">#9838</a>)
- fix: Leave the user name, password and query out of URLs in error messages (<a href="https://github.com/streetsidesoftware/cspell/pull/9835">#9835</a>)

- fix: Report a config file that fails to load instead of crashing (<a href="https://github.com/streetsidesoftware/cspell/pull/9832">#9832</a>)
- fix: Reject a config file when an `${env:NAME}` substitution fails (<a href="https://github.com/streetsidesoftware/cspell/pull/9819">#9819</a>)

- fix: Don't skip files when a dictionary at an unusual file URL fails to load (<a href="https://github.com/streetsidesoftware/cspell/pull/9823">#9823</a>)
- fix: Report an unreadable `CSPELL_CONFIG_PATH` config in `check`, `dictionaries`, `trace`, `suggest` and their API (<a href="https://github.com/streetsidesoftware/cspell/pull/9809">#9809</a>)

- fix: report an unreadable `--config` in `check`, `dictionaries`, `trace` and `suggest` (<a href="https://github.com/streetsidesoftware/cspell/pull/9769">#9769</a>)
- fix: Base the default `.gitignore` root on `--root`, not the current directory (<a href="https://github.com/streetsidesoftware/cspell/pull/9799">#9799</a>)

- fix: Find a config file in the top folder of a disk or virtual file system (<a href="https://github.com/streetsidesoftware/cspell/pull/9797">#9797</a>)
- fix: Export `urlRemoveFilename` from `@cspell/url` (<a href="https://github.com/streetsidesoftware/cspell/pull/9788">#9788</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9870">#9870</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9869">#9869</a>)

## v10.7.0 (2026-12-02)

### Features

- feat: Specify multiple config files in the `check`, `trace`, `suggest`, and `dictionaries` commands (<a href="https://github.com/streetsidesoftware/cspell/pull/9761">#9761</a>)

---

</details>

- feat: Specify multiple config files in the lint API (<a href="https://github.com/streetsidesoftware/cspell/pull/9759">#9759</a>)

---

</details>

- feat: Specify multiple config files in the `cspell lint` CLI (<a href="https://github.com/streetsidesoftware/cspell/pull/9757">#9757</a>)

---

</details>

### Fixes

- fix: Keep `--exclude` globs relative to the current folder (<a href="https://github.com/streetsidesoftware/cspell/pull/9776">#9776</a>)

---

</details>

- fix: cspell-tools: Split dashed camelCase words the same way every time (<a href="https://github.com/streetsidesoftware/cspell/pull/9773">#9773</a>)
- fix: Use `--show-context` for cached results (<a href="https://github.com/streetsidesoftware/cspell/pull/9770">#9770</a>)

- fix: `cspell check` uses the same config files as `cspell lint` (<a href="https://github.com/streetsidesoftware/cspell/pull/9767">#9767</a>)
- fix: Use `cacheStrategy` from the config file when `--cache-strategy` isn't given (<a href="https://github.com/streetsidesoftware/cspell/pull/9762">#9762</a>)

- fix: Don't reuse cached results between runs with different dictionary and file-skipping flags (<a href="https://github.com/streetsidesoftware/cspell/pull/9741">#9741</a>)
- fix: Show broken symbolic links in verbose glob searches (<a href="https://github.com/streetsidesoftware/cspell/pull/9700">#9700</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9754">#9754</a>)

## v10.6.0 (2026-11-28)

### Features

- feat: Make `--config` replace the configuration files where cspell runs (<a href="https://github.com/streetsidesoftware/cspell/pull/9640">#9640</a>)

---

</details>

### Fixes

- fix: Name the YAML single-quote substitution so it can be disabled (<a href="https://github.com/streetsidesoftware/cspell/pull/9733">#9733</a>)
- fix: Combine substitutions and soft word breaks from all configs (<a href="https://github.com/streetsidesoftware/cspell/pull/9732">#9732</a>)

- fix: Treat `''` in YAML as an escaped single quote (<a href="https://github.com/streetsidesoftware/cspell/pull/9731">#9731</a>)

---

</details>

- fix: Build `@cspell/strong-weak-map` on `@streetsidesoftware/auto-resolve-map` (<a href="https://github.com/streetsidesoftware/cspell/pull/9726">#9726</a>)
- fix: Make the list of dictionaries in a collection read-only (<a href="https://github.com/streetsidesoftware/cspell/pull/9721">#9721</a>)

- fix: Reuse in-memory config files given as a `URL` (<a href="https://github.com/streetsidesoftware/cspell/pull/9719">#9719</a>)
- fix: Clear the stops `searchForConfig` remembers when the caches are cleared (<a href="https://github.com/streetsidesoftware/cspell/pull/9709">#9709</a>)

- fix: Check files faster by sharing word lookups between files (<a href="https://github.com/streetsidesoftware/cspell/pull/9699">#9699</a>)

---

</details>

- fix: Reuse dictionary definitions between files (<a href="https://github.com/streetsidesoftware/cspell/pull/9696">#9696</a>)

---

</details>

- fix: Don't reuse cached results between runs with and without "--no-config-search" (<a href="https://github.com/streetsidesoftware/cspell/pull/9683">#9683</a>)
- fix: Show what relative paths are relative to in "cspell lint --help --verbose" (<a href="https://github.com/streetsidesoftware/cspell/pull/9682">#9682</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9704">#9704</a>)

## v10.5.2 (2026-11-18)

### Fixes

- fix: `--gitignore` skips nested repositories in ignored folders again (<a href="https://github.com/streetsidesoftware/cspell/pull/9648">#9648</a>)

---

</details>

- fix: Detect file types by folder, such as `.git/config` (<a href="https://github.com/streetsidesoftware/cspell/pull/9641">#9641</a>)

---

</details>

## v10.5.1 (2026-11-14)

### Fixes

- fix: Let `--force-check` check files skipped by `ignorePathPresets` (<a href="https://github.com/streetsidesoftware/cspell/pull/9634">#9634</a>)
- fix: Spell check .env files like .env.\* files (<a href="https://github.com/streetsidesoftware/cspell/pull/9624">#9624</a>)

- fix: Keep every locale in a locale directive followed by punctuation (<a href="https://github.com/streetsidesoftware/cspell/pull/9629">#9629</a>)

---

</details>

- fix: Make `[!…]` in globs match characters that are not listed (<a href="https://github.com/streetsidesoftware/cspell/pull/9622">#9622</a>)

---

</details>

- fix: Skip more lock files, including pnpm-lock.yaml (<a href="https://github.com/streetsidesoftware/cspell/pull/9619">#9619</a>)

## v10.5.0 (2026-11-13)

### Features

- feat: Skip nested git worktrees by default (<a href="https://github.com/streetsidesoftware/cspell/pull/9604">#9604</a>)

---

</details>

- feat: Add `ignorePathPresets` and skip git's own files by default (<a href="https://github.com/streetsidesoftware/cspell/pull/9600">#9600</a>)

---

</details>

- feat: Add `features.overrideGlobsMatchFilesOnly` so override globs match only the path they name (<a href="https://github.com/streetsidesoftware/cspell/pull/9598">#9598</a>)

---

</details>

- fix: Add a Vim file type for .vim files and .vimrc (<a href="https://github.com/streetsidesoftware/cspell/pull/9579">#9579</a>)

### Fixes

- fix: Check files in a folder whose name starts with a space (<a href="https://github.com/streetsidesoftware/cspell/pull/9608">#9608</a>)

---

</details>

- fix: Check folders named on the command line with `#` or a leading space (<a href="https://github.com/streetsidesoftware/cspell/pull/9610">#9610</a>)

---

</details>

- fix: Glob symbols in a config folder's name no longer match other folders (<a href="https://github.com/streetsidesoftware/cspell/pull/9605">#9605</a>)

---

</details>

- fix: correct the `ignorePaths` default and its `.git/COMMIT_EDITMSG` advice (<a href="https://github.com/streetsidesoftware/cspell/pull/9599">#9599</a>)
- fix: allow globs with `--file` again (<a href="https://github.com/streetsidesoftware/cspell/pull/9601">#9601</a>)

- fix: Fix word splitter pruning for words following compound prefix joined by punctuation (<a href="https://github.com/streetsidesoftware/cspell/pull/9573">#9573</a>)
- fix: Stop skipping files like console.log.ts as log files (<a href="https://github.com/streetsidesoftware/cspell/pull/9589">#9589</a>)

---

</details>

- fix: Add a Vim file type for .vim files and .vimrc (<a href="https://github.com/streetsidesoftware/cspell/pull/9579">#9579</a>)
- fix: Accept long words with many alternate characters (<a href="https://github.com/streetsidesoftware/cspell/pull/9574">#9574</a>)

- fix: Stop `cspell trace` crashing on an empty word with compound words (<a href="https://github.com/streetsidesoftware/cspell/pull/9576">#9576</a>)
- fix: Avoid slow checks on non-ASCII words with many repMap matches (<a href="https://github.com/streetsidesoftware/cspell/pull/9564">#9564</a>)

- fix: Avoid running out of memory on words with many repMap matches (<a href="https://github.com/streetsidesoftware/cspell/pull/9543">#9543</a>)

---

</details>

## v10.4.1 (2026-11-06)

### Fixes

- fix: `cspell init` updates the config in the current directory (<a href="https://github.com/streetsidesoftware/cspell/pull/9552">#9552</a>)
- fix: `cspell init` only changes what you ask for and handles new JSON paths (<a href="https://github.com/streetsidesoftware/cspell/pull/9551">#9551</a>)

- fix: `cspell init` no longer adds the schema to existing config files (<a href="https://github.com/streetsidesoftware/cspell/pull/9550">#9550</a>)
- fix: cspell-tools no longer depends on the glob package (<a href="https://github.com/streetsidesoftware/cspell/pull/9540">#9540</a>)

- fix: Stop storing the file paths of issues in the cache (<a href="https://github.com/streetsidesoftware/cspell/pull/9522">#9522</a>)

---

</details>

- fix: Report cached issues at the file's current location (<a href="https://github.com/streetsidesoftware/cspell/pull/9519">#9519</a>)

---

</details>

- fix: cspell-tools: apply top-level target options and remove options that have no effect (<a href="https://github.com/streetsidesoftware/cspell/pull/9470">#9470</a>)
- fix: A locale that isn't valid no longer stops a file from being checked (<a href="https://github.com/streetsidesoftware/cspell/pull/9501">#9501</a>)

---

</details>

- fix: Ignore the comment closing marker in a locale directive (<a href="https://github.com/streetsidesoftware/cspell/pull/9496">#9496</a>)
- fix: Show "stdin" as the file name when checking stdin (<a href="https://github.com/streetsidesoftware/cspell/pull/9487">#9487</a>)

- fix: Recognize Fortran source files (<a href="https://github.com/streetsidesoftware/cspell/pull/9490">#9490</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9548">#9548</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9494">#9494</a>)

## v10.4.0 (2026-10-14)

### Features

- feat: Add `--glob-symlinks` to follow symbolic links when matching globs (<a href="https://github.com/streetsidesoftware/cspell/pull/9342">#9342</a>)

---

</details>

- feat: Respect `COLUMNS` for help and table width (<a href="https://github.com/streetsidesoftware/cspell/pull/9358">#9358</a>)
- feat: Add `--follow-symlinks` and skip files referenced by symbolic links (<a href="https://github.com/streetsidesoftware/cspell/pull/9340">#9340</a>)

---

</details>

- feat: `--must-find-files` fails when every file was skipped (<a href="https://github.com/streetsidesoftware/cspell/pull/9327">#9327</a>)

---

</details>

### Fixes

- fix: Apply `.gitignore` and `ignorePaths` rules in order (<a href="https://github.com/streetsidesoftware/cspell/pull/9408">#9408</a>)
- fix: cspell-tools: build case-insensitive forms with the dictionary's locale (<a href="https://github.com/streetsidesoftware/cspell/pull/9458">#9458</a>)

---

</details>

- fix: Search dictionaries using the dictionary's locale case rules, to support Turkish `İ` and `I` (<a href="https://github.com/streetsidesoftware/cspell/pull/9449">#9449</a>)

---

</details>

- fix: Recognize MATLAB files (<a href="https://github.com/streetsidesoftware/cspell/pull/9402">#9402</a>)
- fix: Show hidden lint options and issue template help in `cspell --help` (<a href="https://github.com/streetsidesoftware/cspell/pull/9387">#9387</a>)

- fix: Deprecate `cspell-lib/rpc`; import from `@cspell/rpc` (<a href="https://github.com/streetsidesoftware/cspell/pull/9376">#9376</a>)

---

</details>

- fix: `@cspell/strong-weak-map` types compile with the `esnext` lib (<a href="https://github.com/streetsidesoftware/cspell/pull/9371">#9371</a>)
- fix: Published types no longer need `@types/node` (<a href="https://github.com/streetsidesoftware/cspell/pull/9359">#9359</a>)

---

</details>

- fix: Show the lint options in cspell --help (<a href="https://github.com/streetsidesoftware/cspell/pull/9362">#9362</a>)
- fix: Honor `--language-id` and `--locale` when deciding whether to check a file (<a href="https://github.com/streetsidesoftware/cspell/pull/9316">#9316</a>)

---

</details>

- fix(cspell-lib): Check remote documents by URI without passing their text (<a href="https://github.com/streetsidesoftware/cspell/pull/9343">#9343</a>)
- fix: Don't apply a repository's .gitignore to worktrees and submodules inside it (<a href="https://github.com/streetsidesoftware/cspell/pull/9341">#9341</a>)

---

</details>

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9446">#9446</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9405">#9405</a>)

## v10.3.6 (2026-09-29)

### Fixes

- fix: Report unknown CSpell directives again (<a href="https://github.com/streetsidesoftware/cspell/pull/9319">#9319</a>)

---

</details>

- fix(cspell-io): Keep redirected requests under the private root (<a href="https://github.com/streetsidesoftware/cspell/pull/9329">#9329</a>)

---

</details>

- fix: Don't reuse cached results made with different command-line options (<a href="https://github.com/streetsidesoftware/cspell/pull/9318">#9318</a>)

---

</details>

- fix(cspell-lib): Don't scan the text of documents that won't be checked (<a href="https://github.com/streetsidesoftware/cspell/pull/9311">#9311</a>)

---

</details>

- fix: `--show-perf-summary` shows where all of the run's time goes (<a href="https://github.com/streetsidesoftware/cspell/pull/9307">#9307</a>)

## v10.3.5 (2026-09-27)

### Fixes

- fix(cspell-lib): `shouldCheckDocument` honors the `forceCheck` option (<a href="https://github.com/streetsidesoftware/cspell/pull/9303">#9303</a>)
- fix: `--force-check` checks the listed files even when `ignorePaths` or `files` would skip them (<a href="https://github.com/streetsidesoftware/cspell/pull/9300">#9300</a>)

- fix: `files` globs starting with `**` no longer skip `--file` and `--file-list` files in a project under a dot folder (<a href="https://github.com/streetsidesoftware/cspell/pull/9299">#9299</a>)
- fix: Thai text and substitutions are checked and reported correctly (<a href="https://github.com/streetsidesoftware/cspell/pull/9289">#9289</a>)

## v10.3.4 (2026-09-24)

### Fixes

- fix: Report errors (<a href="https://github.com/streetsidesoftware/cspell/pull/9267">#9267</a>)
- fix: ParsedTag can only be boolean values for now. (<a href="https://github.com/streetsidesoftware/cspell/pull/9268">#9268</a>)

- fix: Fix Sponsor cards on npmjs (<a href="https://github.com/streetsidesoftware/cspell/pull/9260">#9260</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9266">#9266</a>)

## v10.3.3 (2026-09-16)

### Fixes

- fix: Add `--json` option to check text for use with AI (<a href="https://github.com/streetsidesoftware/cspell/pull/9254">#9254</a>)
- fix: Mark ParsedTags as read only. (<a href="https://github.com/streetsidesoftware/cspell/pull/9253">#9253</a>)

- fix: Make sure Parser and DocumentParser can be used together. (<a href="https://github.com/streetsidesoftware/cspell/pull/9252">#9252</a>)

## v10.3.2 (2026-09-15)

### Fixes

- fix: Add Experimental Validation setting. (<a href="https://github.com/streetsidesoftware/cspell/pull/9250">#9250</a>)
- fix: Plugin (<a href="https://github.com/streetsidesoftware/cspell/pull/9244">#9244</a>)

- fix: remove unused dependency `fast-json-stable-stringify` (<a href="https://github.com/streetsidesoftware/cspell/pull/9243">#9243</a>)
- fix: Adjust check text to show only the text that was actually checked. (<a href="https://github.com/streetsidesoftware/cspell/pull/9241">#9241</a>)

- fix: Add tags to ParsedText (<a href="https://github.com/streetsidesoftware/cspell/pull/9237">#9237</a>)

## v10.3.1 (2026-09-13)

### Fixes

- fix: Update documentation and schema for recent improvements (<a href="https://github.com/streetsidesoftware/cspell/pull/9222">#9222</a>)
- fix: Add support for soft word breaks (<a href="https://github.com/streetsidesoftware/cspell/pull/9215">#9215</a>)

- fix(cspell-tools): Support multiple replacements in a single entry (<a href="https://github.com/streetsidesoftware/cspell/pull/9212">#9212</a>)
- fix: CSpell-Tools support replacements (<a href="https://github.com/streetsidesoftware/cspell/pull/9205">#9205</a>)

- fix: Revert #9198 (<a href="https://github.com/streetsidesoftware/cspell/pull/9202">#9202</a>)
- fix: Add definitions for custom word breaks (<a href="https://github.com/streetsidesoftware/cspell/pull/9199">#9199</a>)

- fix: Split words on soft hyphens (<a href="https://github.com/streetsidesoftware/cspell/pull/9196">#9196</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9218">#9218</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9208">#9208</a>)

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9198">#9198</a>)

## v10.3.0 (2026-09-08)

### Features

- feat: Add an option to set the kind of dictionary file (<a href="https://github.com/streetsidesoftware/cspell/pull/9178">#9178</a>)

### Fixes

- fix: Add dictionary kind: suggest-words (<a href="https://github.com/streetsidesoftware/cspell/pull/9189">#9189</a>)
- fix: Only hide code-like partial words (<a href="https://github.com/streetsidesoftware/cspell/pull/9163">#9163</a>)

### Documentation

- fix: Add dictionary kind: suggest-words (<a href="https://github.com/streetsidesoftware/cspell/pull/9189">#9189</a>)
- feat: Add an option to set the kind of dictionary file (<a href="https://github.com/streetsidesoftware/cspell/pull/9178">#9178</a>)

## v10.2.2 (2026-09-04)

### Fixes

- fix: Workaround for #9164 (<a href="https://github.com/streetsidesoftware/cspell/pull/9168">#9168</a>)

## v10.2.1 (2026-09-03)

### Fixes

- fix: support soft hyphens in the word splitter (<a href="https://github.com/streetsidesoftware/cspell/pull/9144">#9144</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9143">#9143</a>)

## v10.2.0 (2026-08-31)

### Features

- feat: Support languages without word breaks (Part 2) (<a href="https://github.com/streetsidesoftware/cspell/pull/9133">#9133</a>)
- feat: Support languages without word breaks (Part 1) (<a href="https://github.com/streetsidesoftware/cspell/pull/9131">#9131</a>)

- feat: Add `--force-check` cli option (<a href="https://github.com/streetsidesoftware/cspell/pull/9080">#9080</a>)

### Fixes

- fix: Reduce the size of cspell types when bundled (<a href="https://github.com/streetsidesoftware/cspell/pull/9119">#9119</a>)
- fix(ci): push release tag with GitHub App token so publish.yml triggers (<a href="https://github.com/streetsidesoftware/cspell/pull/9097">#9097</a>)

- fix: Updated package.json exports (<a href="https://github.com/streetsidesoftware/cspell/pull/8965">#8965</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9102">#9102</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9067">#9067</a>)

## v10.1.1 (2026-08-25)

### Fixes

- fix: Do not load .pnp.js files when untrusted (<a href="https://github.com/streetsidesoftware/cspell/pull/9064">#9064</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9055">#9055</a>)

## v10.1.0 (2026-08-22)

### Features

- feat(cspell-junit-reporter): add JUnit XML reporter package (<a href="https://github.com/streetsidesoftware/cspell/pull/8945">#8945</a>)

### Fixes

- fix: allow substitutions across ignored ranges (<a href="https://github.com/streetsidesoftware/cspell/pull/9017">#9017</a>)
- fix: Find the nearest `.git` when a worktree is inside a clone (<a href="https://github.com/streetsidesoftware/cspell/pull/8976">#8976</a>)

- fix: Add .typ extension for Typst (<a href="https://github.com/streetsidesoftware/cspell/pull/8961">#8961</a>)
- fix: Handle Windows UNC Long Path Names (<a href="https://github.com/streetsidesoftware/cspell/pull/8914">#8914</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/9024">#9024</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8995">#8995</a>)

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8990">#8990</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8956">#8956</a>)

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8881">#8881</a>)

## v10.0.1 (2026-05-31)

### Fixes

- fix(cli): ignore closed readline after stdin (<a href="https://github.com/streetsidesoftware/cspell/pull/8862">#8862</a>)
- fix(docs): replace `.json` with `package.json` in configuration docs (<a href="https://github.com/streetsidesoftware/cspell/pull/8861">#8861</a>)

- fix: substitution display and ranges for output checking (<a href="https://github.com/streetsidesoftware/cspell/pull/8838">#8838</a>)
- fix: use env vars for GitHub context expressions in run steps to prevent injection (<a href="https://github.com/streetsidesoftware/cspell/pull/8852">#8852</a>)

## v10.0.0 (2026-04-06)

### Features

- fix: upgrade import-fresh from v3 to v4 (<a href="https://github.com/streetsidesoftware/cspell/pull/8786">#8786</a>)
- feat!: Drop support for Node 20 (<a href="https://github.com/streetsidesoftware/cspell/pull/8779">#8779</a>)

### **BREAKING**

- feat!: Drop support for Node 20 (<a href="https://github.com/streetsidesoftware/cspell/pull/8779">#8779</a>)

### Documentation

- feat!: Drop support for Node 20 (<a href="https://github.com/streetsidesoftware/cspell/pull/8779">#8779</a>)

## v9.8.0 (2026-03-30)

### Features

- feat: make flatpack diff friendly (<a href="https://github.com/streetsidesoftware/cspell/pull/8680">#8680</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8739">#8739</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8688">#8688</a>)

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8670">#8670</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8647">#8647</a>)

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8637">#8637</a>)

## v9.7.0 (2026-02-23)

### Features

- feat: Substitution Part 4 - enable substitutions during document check (<a href="https://github.com/streetsidesoftware/cspell/pull/8630">#8630</a>)
- feat: Substitution Part 3 (<a href="https://github.com/streetsidesoftware/cspell/pull/8616">#8616</a>)

- feat: Substitution Part 2 (<a href="https://github.com/streetsidesoftware/cspell/pull/8599">#8599</a>)
- feat: Support text substitutions prior to spell checking - part 1 (<a href="https://github.com/streetsidesoftware/cspell/pull/8592">#8592</a>)

### Fixes

- fix: Publish 9.7 (<a href="https://github.com/streetsidesoftware/cspell/pull/8634">#8634</a>)
- fix: Support ESLint 10 (<a href="https://github.com/streetsidesoftware/cspell/pull/8620">#8620</a>)

- fix: Prepare to support substitutions (<a href="https://github.com/streetsidesoftware/cspell/pull/8584">#8584</a>)
- fix: cspell-rpc - reduce the size of an RPC result. (<a href="https://github.com/streetsidesoftware/cspell/pull/8574">#8574</a>)

- fix: Add convertToBtrie method to trie-lib (<a href="https://github.com/streetsidesoftware/cspell/pull/8562">#8562</a>)
- refactor: Use standard dispose (<a href="https://github.com/streetsidesoftware/cspell/pull/8559">#8559</a>)

- refactor: Experiment with bundling default dictionaries (<a href="https://github.com/streetsidesoftware/cspell/pull/8556">#8556</a>)
- fix: Enable reading dictionaries from cspell-vfs (<a href="https://github.com/streetsidesoftware/cspell/pull/8553">#8553</a>)

- fix: Work on a bundler for CSpell Dictionaries (<a href="https://github.com/streetsidesoftware/cspell/pull/8532">#8532</a>)
- fix: Add support for MemVfs to cspell-io (<a href="https://github.com/streetsidesoftware/cspell/pull/8543">#8543</a>)

- fix: Add mergeConfig (<a href="https://github.com/streetsidesoftware/cspell/pull/8539">#8539</a>)
- fix: stemming rules part 1 (<a href="https://github.com/streetsidesoftware/cspell/pull/8527">#8527</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8570">#8570</a>)
- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8542">#8542</a>)

## v9.6.4 (2026-02-04)

### Fixes

- fix: add --no-dictionary option to lint command (<a href="https://github.com/streetsidesoftware/cspell/pull/8514">#8514</a>)
- fix: Correctly report blocked dictionaries (<a href="https://github.com/streetsidesoftware/cspell/pull/8506">#8506</a>)

## v9.6.3 (2026-02-02)

### Fixes

- fix: Add `engines` setting (<a href="https://github.com/streetsidesoftware/cspell/pull/8491">#8491</a>)
- refactor: consolidate reporting to file. (<a href="https://github.com/streetsidesoftware/cspell/pull/8481">#8481</a>)

- fix: Move cspell-lib/rpc into its own package (<a href="https://github.com/streetsidesoftware/cspell/pull/8468">#8468</a>)
- fix: Add types for cspell-vfs (<a href="https://github.com/streetsidesoftware/cspell/pull/8451">#8451</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8492">#8492</a>)

## v9.6.2 (2026-01-26)

### Fixes

- fix: Conditionally compress and build bTrie (<a href="https://github.com/streetsidesoftware/cspell/pull/8437">#8437</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8440">#8440</a>)

## v9.6.1 (2026-01-25)

### Fixes

- fix: Move performance monitoring into its own package (<a href="https://github.com/streetsidesoftware/cspell/pull/8431">#8431</a>)
- fix: Add NotifyEmitter (<a href="https://github.com/streetsidesoftware/cspell/pull/8423">#8423</a>)

- refactor: Adjust RPC interface to use a config (<a href="https://github.com/streetsidesoftware/cspell/pull/8420">#8420</a>)
- refactor: Refactor CLI to make it easier to spell check files in parallel (<a href="https://github.com/streetsidesoftware/cspell/pull/8387">#8387</a>)

- refactor: Refactor settings a bit (<a href="https://github.com/streetsidesoftware/cspell/pull/8385">#8385</a>)
- refactor: Refactor internal settings (<a href="https://github.com/streetsidesoftware/cspell/pull/8382">#8382</a>)

- fix: report errors in spelling result. (<a href="https://github.com/streetsidesoftware/cspell/pull/8381">#8381</a>)
- fix: Add CSpell Worker Pool (<a href="https://github.com/streetsidesoftware/cspell/pull/8379">#8379</a>)

- refactor: Clean Up CSpell Worker (<a href="https://github.com/streetsidesoftware/cspell/pull/8372">#8372</a>)
- fix: Add CSpellRPCServer and CSpellRPCClient classes (<a href="https://github.com/streetsidesoftware/cspell/pull/8366">#8366</a>)

- fix: Work on adding support for Workers (<a href="https://github.com/streetsidesoftware/cspell/pull/8363">#8363</a>)

### Dictionary Updates

- fix: Workflow Bot -- Update Dictionaries (main) (<a href="https://github.com/streetsidesoftware/cspell/pull/8433">#8433</a>)

# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.
