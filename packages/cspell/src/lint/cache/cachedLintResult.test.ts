import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Issue, ReportIssueOptions, TextOffset } from '@cspell/cspell-types';
import { IssueType } from '@cspell/cspell-types';
import { describe, expect, expectTypeOf, test } from 'vitest';

import type { LintFileResult } from '../../reporters/index.js';
import type {
    CachedIssue,
    CachedLintResult,
    CachedReportIssueOptions,
    CachedSuggestion,
    CachedTextOffset,
} from './cachedLintResult.js';
import { fromCachedLintResult, toCachedLintResult } from './cachedLintResult.js';

type Suggestion = NonNullable<Issue['suggestionsEx']>[number];

// Every field of a lint type, marked `true` if the cache stores it.
// A new field in a lint type fails to compile here until it is marked.

const lintFileResultFields = {
    fileInfo: false,
    processed: true,
    skippedReason: false,
    issues: true,
    errors: true,
    configErrors: true,
    elapsedTimeMs: false,
    perf: false,
    cached: false,
    reportIssueOptions: true,
    reportItems: false,
} as const satisfies Record<keyof LintFileResult, boolean>;

const issueFields = {
    uri: false,
    text: true,
    offset: true,
    length: true,
    row: true,
    col: true,
    line: true,
    context: true,
    isFlagged: true,
    suggestions: true,
    suggestionsEx: true,
    issueType: true,
    message: true,
    hasSimpleSuggestions: true,
    hasPreferredSuggestions: true,
} as const satisfies Record<keyof Issue, boolean>;

const textOffsetFields = {
    text: true,
    offset: true,
    length: true,
} as const satisfies Record<keyof TextOffset, boolean>;

const suggestionFields = {
    word: true,
    wordAdjustedToMatchCase: true,
    isPreferred: true,
} as const satisfies Record<keyof Suggestion, boolean>;

const reportIssueOptionsFields = {
    unknownWords: true,
    validateDirectives: true,
    showContext: true,
} as const satisfies Record<keyof ReportIssueOptions, boolean>;

type StoredKeys<T> = { [K in keyof T]: T[K] extends true ? K : never }[keyof T];

const filename = fileURLToPath(new URL('doc.md', import.meta.url));
const uri = pathToFileURL(filename).href;

const textOffset: Required<TextOffset> = { text: 'The example line.', offset: 0, length: 17 };
const suggestion: Required<Suggestion> = { word: 'Example', wordAdjustedToMatchCase: 'Example', isPreferred: true };
const reportIssueOptions: Required<ReportIssueOptions> = {
    unknownWords: 'report-simple',
    validateDirectives: true,
    showContext: 20,
};

const issue: Required<Issue> = {
    uri,
    text: 'exampel',
    offset: 4,
    length: 7,
    row: 1,
    col: 5,
    line: textOffset,
    context: textOffset,
    isFlagged: false,
    suggestions: ['example'],
    suggestionsEx: [suggestion],
    issueType: IssueType.spelling,
    message: 'Unknown word.',
    hasSimpleSuggestions: true,
    hasPreferredSuggestions: true,
};

const result: Required<LintFileResult> = {
    fileInfo: { filename, text: 'The exampel line.' },
    processed: true,
    skippedReason: 'not skipped',
    issues: [issue],
    errors: 1,
    configErrors: 2,
    elapsedTimeMs: 100,
    perf: { totalTimeMs: 90 },
    cached: false,
    reportIssueOptions,
    reportItems: [],
};

describe('cachedLintResult', () => {
    test('the stored types have exactly the stored fields', () => {
        expectTypeOf<keyof CachedLintResult>().toEqualTypeOf<StoredKeys<typeof lintFileResultFields>>();
        expectTypeOf<keyof CachedIssue>().toEqualTypeOf<StoredKeys<typeof issueFields>>();
        expectTypeOf<keyof CachedTextOffset>().toEqualTypeOf<StoredKeys<typeof textOffsetFields>>();
        expectTypeOf<keyof CachedSuggestion>().toEqualTypeOf<StoredKeys<typeof suggestionFields>>();
        expectTypeOf<keyof CachedReportIssueOptions>().toEqualTypeOf<StoredKeys<typeof reportIssueOptionsFields>>();
    });

    test('stores every field marked as stored', () => {
        const stored = toCachedLintResult(result);
        const [storedIssue] = stored.issues;

        expect(Object.keys(stored).sort()).toEqual(storedKeys(lintFileResultFields));
        expect(Object.keys(storedIssue).sort()).toEqual(storedKeys(issueFields));
        expect(Object.keys(storedIssue.line).sort()).toEqual(storedKeys(textOffsetFields));
        expect(Object.keys(storedIssue.suggestionsEx?.[0] ?? {}).sort()).toEqual(storedKeys(suggestionFields));
        expect(Object.keys(stored.reportIssueOptions ?? {}).sort()).toEqual(storedKeys(reportIssueOptionsFields));
    });

    test('restores the stored fields at the location of the file', () => {
        const restored = fromCachedLintResult(filename, toCachedLintResult(result));

        expect(restored).toEqual({
            fileInfo: { filename },
            processed: true,
            issues: [issue],
            errors: 1,
            configErrors: 2,
            elapsedTimeMs: undefined,
            cached: true,
            reportIssueOptions,
        });
    });

    test('leaves out fields that are not set', () => {
        const minimal: CachedLintResult = {
            processed: true,
            errors: 0,
            configErrors: 0,
            issues: [{ text: 'exampel', offset: 4, row: 1, col: 5, line: { text: 'The exampel line.', offset: 0 } }],
        };

        const [restoredIssue] = fromCachedLintResult(filename, minimal).issues;

        expect(Object.keys(restoredIssue).sort()).toEqual(['col', 'line', 'offset', 'row', 'text', 'uri']);
        expect(Object.keys(restoredIssue.line).sort()).toEqual(['offset', 'text']);
    });

    test('drops fields that are not part of the stored format', () => {
        const stored = { ...toCachedLintResult(result), extra: 'value' };
        stored.issues = stored.issues.map((storedIssue) => ({ ...storedIssue, isFound: true }));

        const restored = fromCachedLintResult(filename, stored);

        expect(restored).not.toHaveProperty('extra');
        expect(restored.issues[0]).not.toHaveProperty('isFound');
    });
});

function storedKeys(fields: Record<string, boolean>): string[] {
    return Object.keys(fields)
        .filter((key) => fields[key])
        .sort();
}

// cspell:ignore exampel
