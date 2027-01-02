import { unindent } from '@streetsidesoftware/unindent';
import type { AddHelpTextContext, Command, CommandOptions, Help } from 'commander';

import * as App from '../application/index.js';
import { console } from '../console.js';
import { DEFAULT_CACHE_LOCATION, DEFAULT_CACHE_STRATEGY, hasUnmatchedGlobs } from '../lint/index.js';
import type { LinterCliCommandOptions, LinterCliOptions } from '../options.js';
import { cvtLinterCliCommandOptionsToLinterCliOptions, ReportChoicesAll } from '../options.js';
import { canUseColor, getOutputWidth } from '../output/index.js';
import { findInstalledReporter } from '../reporters/index.js';
import { determineTrustLevel } from '../request/index.js';
import { CheckFailed } from '../util/errors.js';
import { validateUnitSize } from '../util/unitNumbers.js';
import {
    collect,
    createNestedHelp,
    crOpt,
    dropDefaults,
    formatOptionGroups,
    groupIndentWidth,
    prefixCollect,
    trustLevelOption,
} from './commandHelpers.js';

const usage = `\
[options] [globs...] [file://<path> ...]
                   [stdin[://<path>]]

Patterns:
 - [globs...]            Glob Patterns
 - [stdin]               Read from "stdin" assume text file.
 - [stdin://<path>]      Read stdin; <path> sets file type and config.
 - [file://<path>]       Check the file at <path>

Examples:
    cspell .                        Recursively check all files.
    cspell lint .                   The same as "cspell ."
    cspell "*.js"                   Check .js files in this directory
    cspell "**/*.js"                Check all .js files recursively
    cspell "src/**/*.js"            Only check .js under src
    cspell "**/*.txt" "**/*.js"     Check both .js and .txt files.
    cspell "**/*.{txt,js,md}"       Check .txt, .js, and .md files.
    cat LICENSE | cspell stdin      Check stdin
    cspell stdin://docs/doc.md      Check stdin as "./docs/doc.md"\
`;

const relativePaths = `
Relative Paths:
  Option                    Relative to
  [globs...]                the --root folder
  [file://<path>]           the --root folder
  [stdin://<path>]          the --root folder
  --file                    the --root folder
  --exclude                 the --root folder
  --cache-location          the --root folder
  --root                    the current directory
  --config                  the current directory
  --file-list               the current directory
    each path in the list   the list file's directory
  --stop-config-search-at   the current directory
  --gitignore-root          the current directory
  --reporter                the current directory`;

const advanced = `
More Examples:

    cspell "**/*.js" --reporter @cspell/cspell-json-reporter
        This will spell check all ".js" files recursively and use
        "@cspell/cspell-json-reporter".

    cspell . --reporter default
        This will force the default reporter to be used overriding
        any reporters defined in the configuration.

    cspell . --reporter ./<path>/reporter.cjs
        Use a custom reporter. See API for details.

    cspell "*.md" --exclude CHANGELOG.md --files README.md CHANGELOG.md
        Spell check only "README.md" but NOT "CHANGELOG.md".

    cspell "/*.md" --no-must-find-files --files $FILES
        Only spell check the "/*.md" files in $FILES,
        where $FILES is a shell variable containing the list of files.

    cspell --help --verbose
        Show all options including hidden options.

References:
    https://cspell.org
    https://github.com/streetsidesoftware/cspell
`;

export function commandLint(prog: Command, opts: CommandOptions): Command {
    const spellCheckCommand = prog.command('lint', opts);
    spellCheckCommand
        .description('Check spelling')
        .optionsGroup('File Options:')
        .addOption(
            crOpt('-r, --root <folder>', 'The folder that globs and files are relative to.').default(
                '.',
                'current directory',
            ),
        )
        .option(
            '-e, --exclude <glob>',
            'Exclude files matching the glob pattern. This option can be used multiple times to add multiple globs.',
            collect,
        )
        // .option(
        //     '--include <glob>',
        //     'Include files matching the glob pattern. This option can be used multiple times.',
        //     collect,
        // )
        .option('--gitignore', 'Ignore files matching glob patterns found in .gitignore files.')
        .option('--no-gitignore', 'Do not use .gitignore files.')
        .option('--gitignore-root <path>', 'Prevent searching for .gitignore files past <path>.', collect)
        .option('--file [file...]', 'Specify files to spell check. They are filtered by the [globs...].', collect)
        .addOption(crOpt('--files [file...]', 'Alias of "--file". Files to spell check.', collect).hideHelp())
        .option(
            '--file-list <path or stdin>',
            'Specify a list of files to be spell checked.' +
                ' The list is filtered against the glob file patterns.' +
                ' Note: the format is 1 file path per line.',
            collect,
        )
        .option('--force-check', 'Check the --file and --file-list files even when they would normally be excluded.')
        .option('--follow-symlinks', 'Allow checking --file and --file-list files referenced by symbolic links.')
        .addOption(
            crOpt('--no-follow-symlinks', 'Skip files referenced by symbolic links.').default(undefined).hideHelp(),
        )
        // The --filter-files option is still under design review.
        // .option('--filter-files', 'Use the `files` configuration to filter files found.')
        // .option(
        //     '--no-filter-files',
        //     'Do NOT use the `files` configuration to filter files (Only applies to --files options).',
        // )
        .option('--max-file-size <size>', 'Prevent checking files larger than <size>, e.g. 1MB, 50KB, 1GB.')

        .optionsGroup('Glob Options:')
        .option('--dot', 'Include files and directories starting with `.` (period) when matching globs.')
        .option('--glob-symlinks', 'Follow symbolic links when matching globs.')
        .addOption(
            crOpt('--no-glob-symlinks', 'Do not follow symbolic links when matching globs.')
                .default(undefined)
                .hideHelp(),
        )

        .optionsGroup('Configuration Options:')
        .option(
            '-c, --config <file>',
            'Specify a configuration file to use. This option can be used multiple times.',
            collect,
        )
        .addOption(crOpt('--config-search', 'Allow searching for configuration files.', undefined).hideHelp())
        .option('--no-config-search', 'Disable the search for configuration near each file.')
        .option(
            '--stop-config-search-at <dir>',
            'Prevent searching for configuration files past <dir>. This option can be used multiple times.',
            collect,
        )
        .addOption(crOpt('--default-configuration', 'Load the default configuration and dictionaries.').hideHelp())
        .addOption(crOpt('--no-default-configuration', 'Do not load the default configuration and dictionaries.'))
        .option('--no-env-substitution', 'Do not replace environment variables in configuration files.')
        .addOption(trustLevelOption())

        .optionsGroup('Spell Checking Options:')
        .option(
            '--locale <locale>',
            'Set language locales, e.g. "en,fr" for English and French, or "en-GB" for British English.',
        )
        .option(
            '--language-id <file-type>',
            'Force programming language for unknown extensions, e.g. "php" or "scala".',
        )
        .addOption(
            crOpt(
                '--languageId <file-type>',
                'Alias of "--language-id". Force programming language for unknown extensions, e.g. "php" or "scala".',
            ).hideHelp(),
        )
        .option('--dictionary <name>', 'Enable a dictionary by name.', collect)
        .addOption(
            crOpt(
                '--no-dictionary <name>',
                'Disable a dictionary by name. Can be used multiple times.',
                prefixCollect('!'),
            ).hideHelp(),
        )
        .option('--disable-dictionary <name>', 'Disable a dictionary by name.', collect)
        .addOption(
            crOpt('--report <level>', 'Set how unknown words are reported.').choices(ReportChoicesAll).default('all'),
        )
        .option('--validate-directives', 'Validate in-document CSpell directives.')
        .addOption(crOpt('--no-validate-directives', 'Do not validate in-document CSpell directives.').hideHelp())

        .optionsGroup('Output Options:')
        .option('--no-issues', 'Do not show the spelling issues.')
        .option('--no-progress', 'Disable progress messages.')
        .option('--no-summary', 'Disable the summary message in the console.')
        .option('-s, --silent', 'Silent mode, suppress error messages.')
        .addOption(
            crOpt('--quiet', 'Only show spelling issues or errors.').implies({
                summary: false,
                progress: false,
            }),
        )
        .option('--words-only', 'Only output the words not found in the dictionaries.')
        .addOption(crOpt('--wordsOnly', 'Only output the words not found in the dictionaries.').hideHelp())
        .option('-u, --unique', 'Only output the first instance of a word not found in the dictionaries.')
        .addOption(crOpt('--relative', 'Issues are displayed with relative paths.').default(true).hideHelp())
        .option('--no-relative', 'Issues are displayed with absolute paths.')
        .option('--show-context', 'Show the surrounding text around an issue.')
        .option('--show-suggestions', 'Show spelling suggestions.')
        .addOption(crOpt('--no-show-suggestions', 'Do not show spelling suggestions or fixes.').default(undefined))
        .option('--issue-template [template]', 'Use a custom issue template. See --help --issue-template for details.')
        .addOption(crOpt('--color', 'Force color.').default(undefined))
        .addOption(crOpt('--no-color', 'Disable color.').default(undefined))
        .option('--reporter <module|path>', 'Specify one or more reporters to use.', collect)
        .addOption(crOpt('--issues-summary-report', 'Output a summary of issues found.').hideHelp())

        .optionsGroup('Exit Options:')
        .option('--no-exit-code', 'Do not return an exit code if issues are found.')
        .addOption(crOpt('--must-find-files', 'Error if no files are found.').default(true).hideHelp())
        .option('--no-must-find-files', 'Do not error if no files are found.')
        .option('--fail-fast', 'Exit after first file with an issue or error.')
        .addOption(crOpt('--no-fail-fast', 'Process all files even if there is an error.').hideHelp())
        .option('--continue-on-error', 'Continue processing files even if there is a configuration error.')

        .optionsGroup('Cache Options:')
        .option('--cache', 'Use cache to only check changed files.')
        .option('--no-cache', 'Do not use cache.')
        .option('--cache-reset', 'Reset the cache file.')
        .addOption(
            crOpt('--cache-strategy <strategy>', 'Strategy to use for detecting changed files.')
                .choices(['content', 'metadata'])
                .default(DEFAULT_CACHE_STRATEGY),
        )
        .addOption(
            crOpt('--cache-location <path>', 'Path to the cache file or directory.').default(DEFAULT_CACHE_LOCATION),
        )

        .optionsGroup('Performance Options:')
        .addOption(crOpt('--show-perf-summary', 'Output a performance summary report.').hideHelp())
        .addOption(
            crOpt('--skip-validation', 'Collect and process files, but do not spell check.')
                .implies({ cache: false })
                .hideHelp(),
        )

        // The help option has no group, so it shows under "Options:".
        // Options added later, such as the global ones, get this group.
        .optionsGroup('Options:')
        .option(
            '-v, --verbose',
            'Display more information about the files being checked. Add more than one -v for increased verbosity.',
            increaseVerbosity,
            0,
        )
        .addOption(crOpt('--debug', 'Output information useful for debugging configuration files.').hideHelp())

        // Legacy options are listed last. They set their own group, so "Options:" stays the default.
        .addOption(crOpt('--legacy', 'Legacy output.').helpGroup('Legacy Options:').hideHelp())
        .addOption(crOpt('--local <local>', 'Deprecated: use --locale.').helpGroup('Legacy Options:').hideHelp())
        .addOption(
            crOpt('--legacy-glob-behavior', 'Make globs in a config file relative to --root.')
                .helpGroup('Legacy Options:')
                .hideHelp(),
        )
        .addOption(
            crOpt(
                '--no-legacy-glob-behavior',
                'Make globs in a config file relative to the config file, not to --root.',
            ).helpGroup('Legacy Options:'),
        )
        // The following options are planned features
        // .option('-w, --watch', 'Watch for any changes to the matching files and report any errors')
        // .option('--force', 'Force the exit value to always be 0')
        // Planned options
        // .option('--import', 'Import a configuration file.', collect)
        .usage(usage)
        .addHelpText('after', augmentCommandHelp)
        .arguments('[globs...]')
        .action(action);

    return spellCheckCommand;
}

async function action(this: Command, fileGlobs: string[], cliOptions: LinterCliCommandOptions) {
    const options = cvtLinterCliCommandOptionsToLinterCliOptions(
        dropDefaults(this, cliOptions, ['cacheStrategy', 'cacheLocation', 'root', 'report']),
    );
    const useExitCode = options.exitCode ?? true;
    if (options.skipValidation) {
        options.cache = false;
    }
    options.color ??= canUseColor(options.color);
    const maxFileSizeErr = validateMaxFileSize(options.maxFileSize);
    if (maxFileSizeErr) {
        this.error(`error: invalid option value for --max-file-size: ${maxFileSizeErr}`);
    }
    const { mustFindFiles, fileList, files, file, forceCheck } = options;
    if (forceCheck && !file?.length && !files?.length && !fileList?.length) {
        this.error('error: --force-check requires --file, --files, or --file-list to be specified');
    }
    if (fileGlobs.length && forceCheck) {
        this.error('error: mixing globs and --force-check is not supported');
    }
    if (options.reporter && determineTrustLevel(options.trustLevel) === 'zero') {
        options.reporter = options.reporter.map(
            (reporter) =>
                findInstalledReporter(reporter) ??
                this.error(
                    `error: the reporter ${reporter} can't be used at the trust level "zero". It must be "default" or the name of a package installed with cspell.`,
                ),
        );
    }
    const result = await App.lint(fileGlobs, options);
    if (!result.files && !result.errors && !hasUnmatchedGlobs(result) && !fileList && !files?.length && !file?.length) {
        this.outputHelp();
        throw new CheckFailed('outputHelp', 1);
    }
    if (result.errors) {
        throw new CheckFailed('check failed', 1);
    }
    const skippedFiles = result.skippedFiles || 0;
    if (mustFindFiles && result.files <= skippedFiles) {
        if (!options.silent) {
            console.error('No files found to check%s.', skippedFiles ? ` (${skippedFiles} skipped)` : '');
        }
        throw new CheckFailed('no files found', 1);
    }
    if (result.issues) {
        const exitCode = useExitCode ? 1 : 0;
        throw new CheckFailed('check failed', exitCode);
    }
    return;
}

function helpIssueTemplate(opts: LinterCliOptions): string {
    if (!('issueTemplate' in opts)) return '';

    return unindent`
      Issue Template:
        Use "--issue-template"  to set the template to use when reporting issues.

        The template is a string that can contain the following placeholders:
        - $filename - the file name
        - $col - the column number
        - $row - the row number
        - $text - the word that is misspelled
        - $message - the issues message: "unknown word", "word is misspelled", etc.
        - $messageColored - the issues message with color based upon the message type.
        - $uri - the URI of the file
        - $suggestions - suggestions for the misspelled word (if requested)
        - $quickFix - possible quick fixes for the misspelled word.
        - $contextFull - the full context of the misspelled word.
        - $contextLeft - the context to the left of the misspelled word.
        - $contextRight - the context to the right of the misspelled word.

        Color is supported using the following template pattern:
        - \`{<style[.style]> <text>}\` - where \`<style>\` is a style name and \`<text>\` is the text to style.

        Styles
        - \`bold\`, \`italic\`, \`underline\`, \`strikethrough\`, \`dim\`, \`inverse\`
        - \`black\`, \`red\`, \`green\`, \`yellow\`, \`blue\`, \`magenta\`, \`cyan\`, \`white\`

        Example:
          --issue-template '{green $filename}:{yellow $row}:{yellow $col} $message {red $text} $quickFix {dim $suggestions}'
    `;
}

/**
 * Add the text after the options to `cspell lint --help`.
 * When the verbose flag is set, show the hidden options.
 */
function augmentCommandHelp(context: AddHelpTextContext): string {
    const command = context.command;
    return lintHelpAfterOptions(command.opts<LinterCliOptions>(), () => {
        const helper = createNestedHelp(command, getOutputWidth() ?? 80);
        // The hidden options are indented one level deeper, so narrow their column to line up with the options above.
        const termWidth = helper.padWidth(command, helper) - groupIndentWidth;
        return hiddenOptionsHelp(helper, command, 'Hidden Options:', termWidth);
    });
}

/**
 * Format the lint options and the help after them, for `cspell --help`.
 * The program answers `--help`, not the lint command, and before the lint options are parsed.
 * So list the lint options here, and parse them from the program's arguments.
 */
export function lintHelpForProgram(context: AddHelpTextContext, lintCommand: Command): string {
    lintCommand.parseOptions(context.command.args);
    const helper = createNestedHelp(lintCommand, getOutputWidth() ?? 80);
    // One column width for the visible and the hidden options, so they line up.
    const termWidth = Math.max(...lintCommand.options.map((opt) => opt.flags.length));
    const options = lintCommand.options.filter((opt) => !opt.hidden);
    const heading = `Options for "${lintCommand.name()}" (the default command):`;
    const optionsHelp = formatOptionGroups(helper, lintCommand, heading, options, termWidth);
    const hiddenHeading = `Hidden options for "${lintCommand.name()}":`;
    const afterOptions = lintHelpAfterOptions(lintCommand.opts<LinterCliOptions>(), () =>
        hiddenOptionsHelp(helper, lintCommand, hiddenHeading, termWidth),
    );
    return ['', ...optionsHelp, ''].join('\n') + afterOptions;
}

/**
 * List the hidden options, after a blank line.
 * @returns the lines, or none when the command has no hidden options.
 */
function hiddenOptionsHelp(helper: Help, command: Command, heading: string, termWidth: number): string[] {
    const hiddenOptions = command.options.filter((opt) => opt.hidden);
    if (!hiddenOptions.length) return [];
    return ['', ...formatOptionGroups(helper, command, heading, hiddenOptions, termWidth)];
}

/**
 * Format the help after the options: the issue template, the hidden options, the relative paths, and more examples.
 * The hidden options and the relative paths show only when the verbose flag is set,
 * so `listHiddenOptions` is called only then.
 */
function lintHelpAfterOptions(opts: LinterCliOptions, listHiddenOptions: () => string[]): string {
    const output: string[] = [];
    if (opts.verbose) {
        output.push(...listHiddenOptions(), relativePaths);
    }
    output.push(advanced);
    return helpIssueTemplate(opts) + output.join('\n');
}

function validateMaxFileSize(size: string | undefined): string | undefined {
    if (!size) return undefined;
    return validateUnitSize(size);
}

function increaseVerbosity(_dummyValue: unknown, previous: number): number {
    return previous + 1;
}
