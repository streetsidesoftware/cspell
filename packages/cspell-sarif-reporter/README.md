# @cspell/cspell-sarif-reporter

Save spelling issues from [cspell](https://cspell.org/) in the
[SARIF 2.1.0](https://docs.oasis-open.org/sarif/sarif/v2.1.0/os/sarif-v2.1.0-os.html) format.

## Install

Install the reporter alongside cspell in the project.

```sh
npm install --save-dev cspell @cspell/cspell-sarif-reporter
```

## Usage

Write a single SARIF log to standard output.

```sh
npx cspell README.md --reporter @cspell/cspell-sarif-reporter
```

To keep the usual terminal output and save the log to a file, configure both reporters.

**`cspell.json`**

```json
{
  "reporters": ["default", ["@cspell/cspell-sarif-reporter", { "outFile": "reports/cspell.sarif" }]]
}
```

The reporter creates missing directories. Relative paths start at the folder specified by `--root`, or the current
working directory by default. Omit `outFile`, use an empty string, or set it to `"stdout"` for standard output.
Use `"stderr"` for standard error.

## Reading the log

Each issue is a warning with one of three rule IDs.

| Rule ID            | Meaning           |
| ------------------ | ----------------- |
| `cspell/spelling`  | Unknown word      |
| `cspell/forbidden` | Forbidden word    |
| `cspell/directive` | Invalid directive |

The base ID `%SRCROOT%` refers to the root folder of the check. Files outside that folder have absolute file URIs.
Issues without a source file have no location. Line and column numbers start at 1. Columns count UTF-16 code units.
The end column, when available, points just past the word.

Processing errors appear as tool execution notifications and mark the run as unsuccessful. Spelling issues alone
leave the run successful. The reporter does not change cspell's exit code.
