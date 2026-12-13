---
title: 'GitHub Action Settings'
sidebar_position: 20
sidebar_label: cspell-action
---

import CspellActionUsage from '@site/src/snippets/cspell-action/usage.md';

# GitHub Action Settings

Settings for [cspell-action](https://github.com/streetsidesoftware/cspell-action).

## GitHub Workflow Job Settings

- `files` -- Define glob patterns to filter the files to be checked. Use a new line between patterns to define multiple patterns. The default is to check ALL files that were changed in the pull_request or push. Note: `ignorePaths` defined in cspell.json still apply.
- `check_dot_files` -- Check files and directories starting with `.`. Allowed values are: true, false, explicit (default). With `explicit`, only glob patterns that name `.` files explicitly match them.
- `root` -- The point in the directory tree to start spell checking. If not provided, the working directory is used.
- `inline` -- Notification level to use with inline reporting of spelling errors. Allowed values are: warning (default), error, none.
- `treat_flagged_words_as_errors` -- Treat flagged / forbidden words as errors. Allowed values are: true, false (default).
- `suggestions` -- Generate spelling suggestions. Allowed values are: true, false (default).
- `strict` -- Determines if the action should be failed if any spelling issues are found. Allowed values are: true (default), false.
- `incremental_files_only` -- Limit the files checked to the ones in the pull request or push. Allowed values are: true (default), false.
- `config` -- Path to a CSpell configuration file, such as `cspell.json`. To use more than one, list one per line. If not provided, the nearest configuration file is used.
- `config_search` -- Search for CSpell configuration files near each file checked. Allowed values are: true, false. If not provided, the CSpell default is used.
- `trust_config` -- Trust the repository's CSpell configuration files. When false, JavaScript and TypeScript configuration files are not loaded. Allowed values are: true, false. If not provided, the CSpell default is used.
- `verbose` -- Increase the log output to include progress. Allowed values are: true, false (default).
- `use_cspell_files` -- Use the `files` setting found in the CSpell configuration instead of the `files` input. Allowed values are: true, false (default).
- `report` -- Set how unknown words are reported. Allowed values are: all, simple, typos, flagged. If not provided, the [`unknownWords`](./auto_properties.md#settings-unknownwords) setting in the CSpell configuration is used.
- `summary` -- Add a summary of the results to the job summary of the workflow run. Allowed values are: true, false (default).

**Example**

<CspellActionUsage />
