// @ts-check

import cspellESLintPluginRecommended from '@cspell/eslint-plugin/recommended';
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import nodePlugin from 'eslint-plugin-n';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unicorn from 'eslint-plugin-unicorn';
import tsEslint from 'typescript-eslint';

// mimic CommonJS variables -- not needed if using CommonJS
// import { FlatCompat } from "@eslint/eslintrc";
// const __dirname = fileURLToPath(new URL('.', import.meta.url));
// const compat = new FlatCompat({baseDirectory: __dirname, recommendedConfig: eslint.configs.recommended});

const checkSpelling = !!process.env.CSPELL_CHECK_SPELLING;

const browserOnly = 'This package must work in the browser.';
const useOwnAssert = 'Use `internalAssert`, `applicationAssert` or `assertOrThrow` from `util/errors.ts`.';
const nodeAsserts = ['assert', 'assert/strict', 'node:assert', 'node:assert/strict'];
const nodeGlobals = ['Buffer', 'global', 'process', 'require', 'setImmediate', '__dirname', '__filename'];

export default defineConfig(
    eslint.configs.recommended,
    nodePlugin.configs['flat/recommended'],
    ...tsEslint.configs.recommended,
    {
        languageOptions: {
            parserOptions: {
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },
    {
        ignores: ['**/*.json'],
        plugins: {
            unicorn,
        },
        rules: {
            // Disable these rules
            'unicorn/catch-error-name': 'off',
            'unicorn/consistent-function-scoping': 'off',
            'unicorn/explicit-length-check': 'off',
            'unicorn/filename-case': 'off',
            'unicorn/import-style': 'off',
            'unicorn/no-array-callback-reference': 'off',
            'unicorn/no-array-reduce': 'off',
            'unicorn/no-await-expression-member': 'off',
            'unicorn/no-nested-ternary': 'off',
            'unicorn/no-new-array': 'off', // new Array(size) is 10x faster than Array.from({length: size})
            'unicorn/no-useless-spread': 'off', // makes dangerous fixes
            'unicorn/no-useless-undefined': 'off', // Breaks return types and other things
            'unicorn/no-zero-fractions': 'off',
            'unicorn/number-literal-case': 'off', // doesn't fix anything, might conflict with other rules.
            'unicorn/prefer-default-parameters': 'off', // Its fixes change behavior: a default replaces only undefined, not null, '' or 0. Defaults can make signatures harder to read.
            'unicorn/prefer-event-target': 'off', // It is broken
            'unicorn/prefer-logical-operator-over-ternary': 'off', // single line ternary is fine
            'unicorn/prefer-math-trunc': 'off', // incorrectly sets Enums.
            'unicorn/prefer-native-coercion-functions': 'off', // Makes some strange choices
            'unicorn/prefer-string-slice': 'off', // substring is used where it make the most sense.
            'unicorn/prefer-ternary': 'off', // Turns guard clauses into ternaries; guards tell the reader something.
            'unicorn/prefer-top-level-await': 'off', // it will be possible to require a module that does not use top level await.
            'unicorn/prevent-abbreviations': 'off',

            // Maybe later
            'unicorn/better-regex': 'off', // Not sure if it is an improvement.
            'unicorn/new-for-builtins': 'off',
            'unicorn/no-array-for-each': 'off',
            'unicorn/no-array-method-this-argument': 'off', // Too many false positives
            'unicorn/no-for-loop': 'off',
            'unicorn/no-negated-condition': 'off', // Too picky - works against implying the most common branch.
            'unicorn/prefer-at': 'off',

            // Enable these rules to help with on boarding eslint.
            'unicorn/numeric-separators-style': [
                'error',
                {
                    hexadecimal: {
                        minimumDigits: 5,
                        groupLength: 4,
                    },
                },
            ],
            'unicorn/empty-brace-spaces': 'error',
            'unicorn/error-message': 'error',
            'unicorn/escape-case': 'error',
            'unicorn/expiring-todo-comments': 'error',
            'unicorn/no-abusive-eslint-disable': 'error',
            'unicorn/no-anonymous-default-export': 'error',
            'unicorn/no-array-push-push': 'error', // This isn't really a problem
            'unicorn/no-await-in-promise-methods': 'error',
            'unicorn/no-console-spaces': 'error',
            'unicorn/no-document-cookie': 'error',
            'unicorn/no-empty-file': 'error',
            'unicorn/no-hex-escape': 'error',
            'unicorn/no-instanceof-array': 'error',
            'unicorn/no-invalid-remove-event-listener': 'error',
            'unicorn/no-lonely-if': 'error',
            'unicorn/no-new-buffer': 'error',
            'unicorn/no-null': 'error',
            'unicorn/no-object-as-default-parameter': 'error',
            'unicorn/no-process-exit': 'error',
            'unicorn/no-single-promise-in-promise-methods': 'error',
            'unicorn/no-static-only-class': 'error',
            'unicorn/no-thenable': 'error',
            'unicorn/no-this-assignment': 'error',
            'unicorn/no-typeof-undefined': 'error',
            'unicorn/no-unnecessary-await': 'error',
            'unicorn/no-unnecessary-polyfills': 'error',
            'unicorn/no-unreadable-array-destructuring': 'error',
            'unicorn/no-unreadable-iife': 'error',
            'unicorn/no-useless-fallback-in-spread': 'error',
            'unicorn/no-useless-length-check': 'error',
            'unicorn/no-useless-promise-resolve-reject': 'error',
            'unicorn/no-useless-switch-case': 'error',
            'unicorn/prefer-add-event-listener': 'error',
            'unicorn/prefer-array-find': 'error',
            'unicorn/prefer-array-flat-map': 'error',
            'unicorn/prefer-array-flat': 'error',
            'unicorn/prefer-array-index-of': 'error',
            'unicorn/prefer-array-some': 'error',
            'unicorn/prefer-blob-reading-methods': 'error',
            'unicorn/prefer-code-point': 'error',
            'unicorn/prefer-date-now': 'error',
            'unicorn/prefer-dom-node-append': 'error',
            'unicorn/prefer-dom-node-dataset': 'error',
            'unicorn/prefer-dom-node-remove': 'error',
            'unicorn/prefer-dom-node-text-content': 'error',
            'unicorn/prefer-export-from': 'error',
            'unicorn/prefer-includes': 'error',
            'unicorn/prefer-keyboard-event-key': 'error',
            'unicorn/prefer-modern-dom-apis': 'error',
            'unicorn/prefer-modern-math-apis': 'error',
            'unicorn/prefer-module': 'error',
            'unicorn/prefer-negative-index': 'error',
            'unicorn/prefer-node-protocol': 'error',
            'unicorn/prefer-number-properties': 'error',
            'unicorn/prefer-object-from-entries': 'error',
            'unicorn/prefer-optional-catch-binding': 'error',
            'unicorn/prefer-prototype-methods': 'error',
            'unicorn/prefer-query-selector': 'error',
            'unicorn/prefer-reflect-apply': 'error',
            'unicorn/prefer-regexp-test': 'error',
            'unicorn/prefer-set-has': 'error',
            'unicorn/prefer-set-size': 'error',
            'unicorn/prefer-spread': 'error',
            'unicorn/prefer-string-replace-all': 'error',
            'unicorn/prefer-string-starts-ends-with': 'error',
            'unicorn/prefer-string-trim-start-end': 'error',
            'unicorn/prefer-switch': 'error',
            'unicorn/prefer-type-error': 'error',
            'unicorn/relative-url-style': 'error',
            'unicorn/require-array-join-separator': 'error',
            'unicorn/require-number-to-fixed-digits-argument': 'error',
            'unicorn/switch-case-braces': 'error',
            'unicorn/template-indent': 'error',
            'unicorn/text-encoding-identifier-case': 'error',
            'unicorn/throw-new-error': 'error',

            // To be evaluated
            'no-useless-assignment': 'warn', // Too many false positives, and it isn't really a problem.
        },
    },
    {
        ignores: [
            '.claude/worktrees/**',
            '.github/**/*.yaml',
            '.github/**/*.yml',
            '.worktrees/**',
            '**/__snapshots__/**',
            '**/.docusaurus/**',
            '**/.temp/**',
            '**/.yarn/**',
            '**/[Ss]amples/**', // cspell:disable-line
            '**/[Tt]emp/**',
            '**/*.d.cts',
            '**/*.d.mts',
            '**/*.d.ts',
            '**/*.map',
            '**/build/**',
            '**/coverage/**',
            '**/cspell-default.config.js',
            '**/dist.*/**',
            '**/dist/**',
            '**/fixtures/**',
            '**/lib-bundled/**',
            '**/node_modules/**',
            '**/src/**/*.cjs',
            '**/src/generated/**',
            '**/temp/**',
            '**/webpack*.js',
            'examples/yarn/**',
            'integration-tests/repositories/**',
            'package-lock.json',
            'packages/*/dist/**',
            'packages/*/esm/**',
            'packages/*/fixtures/**',
            'packages/*/out/**',
            'test-fixtures/**',
            'test-packages/cspell-eslint-plugin/**',
            'test-packages/yarn/**',
            'tools/*/lib/**',
            'website',
            'website/**', // checked with a different config
        ],
    },
    {
        plugins: {
            'simple-import-sort': simpleImportSort,
        },
        rules: {
            'simple-import-sort/imports': 'error',
            'simple-import-sort/exports': 'error',
        },
    },
    {
        files: ['**/*.{ts,cts,mts,tsx,js,mjs,cjs}'],
        rules: {
            // Note: you must disable the base rule as it can report incorrect errors
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    args: 'all',
                    argsIgnorePattern: '^_',
                    caughtErrors: 'all',
                    caughtErrorsIgnorePattern: '^_',
                    destructuredArrayIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    ignoreRestSiblings: true,
                },
            ],
            'n/no-missing-import': [
                'off', // disabled because it is not working correctly
                {
                    tryExtensions: ['.d.ts', '.d.mts', '.d.cts', '.ts', '.cts', '.mts', '.js', '.cjs', '.mjs'],
                },
            ],
            eqeqeq: ['error', 'always'],
        },
    },
    {
        files: ['**/*.{ts,mts,cts,tsx}'],
        ignores: ['**/*.d.*'],
        plugins: {
            import: importPlugin,
        },
        languageOptions: {
            parser: tsEslint.parser,
            parserOptions: {
                // project: true, // Uses your tsconfig.json
            },
        },
        settings: {
            'import/resolver': {
                // This is the critical part for TypeScript support
                typescript: {
                    alwaysTryTypes: true,
                },
            },
        },
        rules: {
            'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
            'import/no-duplicates': ['error', { 'prefer-inline': false }],
            '@typescript-eslint/no-import-type-side-effects': 'error',
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
            ],
        },
    },
    {
        files: ['**/*.cts', '**/*.cjs'],
        rules: {
            'unicorn/prefer-module': 'off',
            '@typescript-eslint/no-var-requires': 'off',
            '@typescript-eslint/no-require-imports': 'off',
        },
    },
    {
        files: ['**/*.json'],
        rules: {
            '@typescript-eslint/no-unused-expressions': 'off',
            'unicorn/no-null': 'off',
        },
    },
    {
        files: [
            '**/__mocks__/**',
            '**/*.spec.*',
            '**/*.test.*',
            '**/build.mjs',
            '**/tsdown.config.*',
            '**/tsup.config.*',
            '**/rollup.config.mjs',
            '**/eslint.config.mjs',
            '**/perf/**',
            '**/*.perf.*',
            '**/test.*',
            '**/test-*',
            '**/test*/**',
        ],
        rules: {
            'n/no-extraneous-require': 'off', // Mostly for __mocks__ and test files
            'n/no-extraneous-import': 'off',
            'n/no-unpublished-import': 'off',
            'n/no-unsupported-features/node-builtins': 'off', // tests may need to import built in modules that aren't supported in all versions of node.
            '@typescript-eslint/no-explicit-any': 'off', // any is allowed in tests
            'unicorn/no-null': 'off', // null is allowed in tests
            'unicorn/prefer-module': 'off', // require.resolve is allowed in tests
            'unicorn/error-message': 'off',
            'unicorn/no-useless-undefined': 'off', // undefined is allowed in tests
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { prefer: 'type-imports', fixStyle: 'separate-type-imports', disallowTypeAnnotations: false },
            ],
            'no-useless-assignment': 'off',
        },
    },
    {
        // These packages must work in the browser. The test packages also bundle them for the browser.
        files: ['packages/cspell-dictionary/src/**', 'packages/cspell-trie-lib/src/**'],
        ignores: ['**/__mocks__/**', '**/*.spec.*', '**/*.test.*', '**/perf/**', '**/*.perf.*', '**/test*/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [{ group: ['node:*'], message: browserOnly }],
                    paths: [{ name: '@cspell/url', message: 'It imports Node.js modules.' }],
                },
            ],
            'no-restricted-globals': ['error', ...nodeGlobals.map((name) => ({ name, message: browserOnly }))],
            'no-restricted-properties': [
                'error',
                ...nodeGlobals.map((property) => ({ object: 'globalThis', property, message: browserOnly })),
            ],
        },
    },
    {
        files: ['packages/cspell/src/**'],
        ignores: ['**/*.test.*', '**/*.perf.*'],
        rules: {
            'no-restricted-imports': ['error', { paths: nodeAsserts.map((name) => ({ name, message: useOwnAssert })) }],
        },
    },
    {
        files: ['**/*.{ts,mts,cts}'],
        rules: {
            // Turn off for now
            '@typescript-eslint/no-unused-expressions': 'off',
            '@typescript-eslint/no-empty-object-type': 'off',
        },
    },
    {
        files: ['**/*.test.{ts,mts,cts}', '**/*.spec.ts'],
        rules: {
            '@typescript-eslint/no-unused-expressions': 'off',
        },
    },
    {
        files: ['**/vitest.config.*', '**/jest.config.*', '**/__mocks__/**'],
        rules: {
            '@typescript-eslint/no-require-imports': 'off',
            'n/no-extraneous-import': 'off',
            'n/no-extraneous-require': 'off',
            'no-undef': 'off',
            'unicorn/prefer-module': 'off',
        },
    },
    ...(checkSpelling ? [cspellESLintPluginRecommended] : []),
);
