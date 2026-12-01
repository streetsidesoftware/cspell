import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Issue, ReportIssueOptions, TextOffset } from '@cspell/cspell-types';
import { IssueType } from '@cspell/cspell-types';
import { describe, expect, expectTypeOf, test } from 'vitest';

import type { LintFileResult } from '../../reporters/index.js';
import { extractContext } from '../../util/extractContext.js';
import type {
    CachedIssue,
    CachedLine,
    CachedLintResult,
    CachedReportIssueOptions,
    CachedSuggestion,
} from './cachedLintResult.js';
import { fromCachedLintResult, needsDocumentText, toCachedLintResult } from './cachedLintResult.js';

type Suggestion = NonNullable<Issue['suggestionsEx']>[number];

/**
 * Lists every field of a lint type, and whether the cache file stores it.
 *
 * Each field is marked `true` when the cache stores it.
 * The cache stores only what it needs to reproduce a result.
 */
type StoredFields<T> = Record<keyof T, boolean>;

const lintFileResultFields = {
    fileInfo: false, // Rebuilt from the file name.
    processed: true,
    skippedReason: false, // Only set for skipped files, which are never cached.
    issues: true,
    errors: true,
    configErrors: true,
    elapsedTimeMs: false, // Measured by each run.
    perf: false, // Measured only when the file is checked.
    cached: false, // Set when a result is loaded.
    reportIssueOptions: true,
    reportItems: false,
} as const satisfies StoredFields<LintFileResult>;

const issueFields = {
    uri: false, // Calculated from the file name.
    text: true,
    offset: true,
    length: true,
    row: true,
    col: false, // Calculated from `offset` and `line.offset`.
    line: true,
    context: false, // Calculated from the run's `showContext`.
    isFlagged: true,
    suggestions: false, // The words of `suggestionsEx`.
    suggestionsEx: true,
    issueType: true,
    message: true,
    hasSimpleSuggestions: true,
    hasPreferredSuggestions: true,
} as const satisfies StoredFields<Issue>;

const lineFields = {
    text: true,
    offset: true,
    length: true,
} as const satisfies StoredFields<TextOffset>;

const suggestionFields = {
    word: true,
    wordAdjustedToMatchCase: true,
    isPreferred: true,
} as const satisfies StoredFields<Suggestion>;

const reportIssueOptionsFields = {
    unknownWords: true,
    validateDirectives: true,
    showContext: true,
} as const satisfies StoredFields<ReportIssueOptions>;

type StoredKeys<T> = { [K in keyof T]: T[K] extends true ? K : never }[keyof T];

const filename = fileURLToPath(new URL('doc.md', import.meta.url));
const uri = pathToFileURL(filename).href;

const documentText = 'The first line.\nThe exampel line.\n';
const lineText = 'The exampel line.\n';
const lineOffset = documentText.indexOf(lineText);
const offset = lineOffset + 4;
// A line whose text was transformed, so it differs from the document.
const transformedLine: Required<TextOffset> = {
    text: 'The example line.\n',
    offset: lineOffset,
    length: lineText.length,
};
const suggestion: Required<Suggestion> = { word: 'Example', wordAdjustedToMatchCase: 'Example', isPreferred: true };
const reportIssueOptions: Required<ReportIssueOptions> = {
    unknownWords: 'report-simple',
    validateDirectives: true,
    showContext: 20,
};

const issue: Required<Issue> = {
    uri,
    text: 'exampel',
    offset,
    length: 7,
    row: 2,
    col: 5,
    line: transformedLine,
    context: extractContext({ line: transformedLine, offset, text: 'exampel' }, 20),
    isFlagged: false,
    suggestions: ['Example'],
    suggestionsEx: [suggestion],
    issueType: IssueType.spelling,
    message: 'Unknown word.',
    hasSimpleSuggestions: true,
    hasPreferredSuggestions: true,
};

const result: Required<LintFileResult> = {
    fileInfo: { filename, text: documentText },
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
        expectTypeOf<keyof CachedLine>().toEqualTypeOf<StoredKeys<typeof lineFields>>();
        expectTypeOf<keyof CachedSuggestion>().toEqualTypeOf<StoredKeys<typeof suggestionFields>>();
        expectTypeOf<keyof CachedReportIssueOptions>().toEqualTypeOf<StoredKeys<typeof reportIssueOptionsFields>>();
    });

    test('stores every field marked as stored', () => {
        const stored = toCachedLintResult(result);
        const [storedIssue] = stored.issues;

        expect(Object.keys(stored).sort()).toEqual(storedKeys(lintFileResultFields));
        expect(Object.keys(storedIssue).sort()).toEqual(storedKeys(issueFields));
        expect(Object.keys(storedIssue.line).sort()).toEqual(storedKeys(lineFields));
        expect(Object.keys(storedIssue.suggestionsEx?.[0] ?? {}).sort()).toEqual(storedKeys(suggestionFields));
        expect(Object.keys(stored.reportIssueOptions ?? {}).sort()).toEqual(storedKeys(reportIssueOptionsFields));
    });

    test('restores the stored fields at the location of the file', () => {
        const restored = fromCachedLintResult(filename, toCachedLintResult(result), documentText, 20);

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

    test('adds context only when the run shows it', () => {
        const restored = fromCachedLintResult(filename, toCachedLintResult(result), documentText, 0);

        expect(restored.issues[0]).not.toHaveProperty('context');
    });

    test('leaves out line text that matches the document', () => {
        const line = { text: lineText, offset: lineOffset };
        const stored = toCachedLintResult({ ...result, issues: [{ ...issue, line }] });

        expect(stored.issues[0].line).toEqual({ offset: lineOffset, length: lineText.length });
        expect(needsDocumentText(stored)).toBe(true);
        expect(fromCachedLintResult(filename, stored, documentText, 0).issues[0].line).toEqual(line);
    });

    test('keeps line text that differs from the document', () => {
        const stored = toCachedLintResult(result);

        expect(stored.issues[0].line).toEqual(transformedLine);
        expect(needsDocumentText(stored)).toBe(false);
    });

    test('keeps line text when the document text is unknown', () => {
        const line = { text: lineText, offset: lineOffset };
        const stored = toCachedLintResult({ ...result, fileInfo: { filename }, issues: [{ ...issue, line }] });

        expect(stored.issues[0].line).toEqual({ text: lineText, offset: lineOffset });
    });

    test('leaves out fields that are not set', () => {
        const minimal: CachedLintResult = {
            processed: true,
            errors: 0,
            configErrors: 0,
            issues: [{ text: 'exampel', offset, row: 2, line: { text: lineText, offset: lineOffset } }],
        };

        const [restoredIssue] = fromCachedLintResult(filename, minimal, '', 0).issues;

        expect(Object.keys(restoredIssue).sort()).toEqual(['col', 'line', 'offset', 'row', 'text', 'uri']);
        expect(Object.keys(restoredIssue.line).sort()).toEqual(['offset', 'text']);
    });

    test('drops fields that are not part of the stored format', () => {
        const stored = { ...toCachedLintResult(result), extra: 'value' };
        stored.issues = stored.issues.map((storedIssue) => ({ ...storedIssue, isFound: true }));

        const restored = fromCachedLintResult(filename, stored, documentText, 0);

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
