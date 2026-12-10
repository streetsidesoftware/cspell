```yaml
- uses: streetsidesoftware/cspell-action@v9.3.0
  with:
    # Define glob patterns to filter the files to be checked. Use a new line between patterns to define multiple patterns.
    # The default is to check ALL files that were changed in the pull_request or push.
    # Note: `ignorePaths` defined in cspell.json still apply.
    # Example:
    #   files: |
    #     **/*.{ts,js}
    #     !dist/**/*.{ts,js}
    files: ''

    # Limit the files checked to the ones in the pull request or push.
    incremental_files_only: 'true'

    # Path to a CSpell configuration file, e.g. `cspell.json` or `cspell.config.yaml`.
    # To include multiple configuration files, list one per line:
    #   config: |
    #     cspell.json
    #     cspell.ci.json
    # If not provided, the spell checker will search for the nearest configuration file.
    config: ''

    # Search for CSpell configuration files near each file checked.
    # Allowed values are: true, false
    # If not provided, the CSpell default is used.
    config_search: ''

    # Trust the repository's CSpell configuration files.
    # When false, CSpell does not load JavaScript or TypeScript configuration files
    # (.js, .cjs, .mjs, .ts, .mts, .cts). Search skips them, and naming or importing one is an error.
    # Reporters named in configuration files are not loaded either.
    # Allowed values are: true, false
    # If not provided, the CSpell default is used.
    trust_config: ''

    # The point in the directory tree to start spell checking.
    # If not provided, the working directory is used.
    root: ''

    # Notification level to use with inline reporting of spelling errors.
    # Allowed values are: warning, error, none
    inline: warning

    # Treat flagged / forbidden words as errors.
    # Allowed values are: true, false
    treat_flagged_words_as_errors: 'false'

    # Determines if the action should be failed if any spelling issues are found.
    # Allowed values are: true, false
    strict: 'true'

    # Generate Spelling suggestions.
    suggestions: 'false'

    # Increase the log output to include progress.
    # Allowed values are: true, false
    verbose: 'false'

    # Check files and directories starting with `.`.
    # - "true" - glob searches will match against `.dot` files.
    # - "false" - `.dot` files will NOT be checked.
    # - "explicit" - glob patterns can match explicit `.dot` patterns.
    check_dot_files: explicit

    # Use the `files` setting from the CSpell configuration file.
    # - "true" - Overrides the `input.files` setting.
    # - "false" - Use the `input.files` setting.
    use_cspell_files: 'false'

    # Set how unknown words are reported.
    # - "all" - all issues are reported.
    # - "simple" - only unknown words are reported.
    # - "typos" - only typos are reported.
    # - "flagged" - only flagged words are reported.
    report: ''

    # Include a summary of the results in the output.
    # Allowed values are: true, false
    summary: 'false'
```
