import type { Issue, ReportIssueOptions, TextOffset } from '@cspell/cspell-types';
import { toFileURL } from '@cspell/url';

import type { LintFileResult } from '../../reporters/index.js';
import { clean } from '../../util/util.js';

type Suggestion = NonNullable<Issue['suggestionsEx']>[number];

// The stored types are the format of the cache file. They are declared here, not derived from the lint types,
// so a change to the lint types can't change the format unnoticed.

/**
 * A lint result as stored in the cache file.
 */
export interface CachedLintResult {
    processed: boolean;
    errors: number;
    configErrors: number;
    reportIssueOptions?: CachedReportIssueOptions | undefined;
    /** Stored without a location: an issue takes the location of the file being checked. */
    issues: CachedIssue[];
}

export interface CachedIssue {
    text: string;
    offset: number;
    length?: number | undefined;
    row: number;
    col: number;
    line: CachedTextOffset;
    context?: CachedTextOffset | undefined;
    isFlagged?: boolean | undefined;
    suggestions?: string[] | undefined;
    suggestionsEx?: CachedSuggestion[] | undefined;
    /**
     * - `0`: a spelling issue.
     * - `1`: a directive issue.
     */
    issueType?: 0 | 1 | undefined;
    message?: string | undefined;
    hasSimpleSuggestions?: boolean | undefined;
    hasPreferredSuggestions?: boolean | undefined;
}

export interface CachedTextOffset {
    text: string;
    offset: number;
    length?: number | undefined;
}

export interface CachedSuggestion {
    word: string;
    wordAdjustedToMatchCase?: string | undefined;
    isPreferred?: boolean | undefined;
}

export interface CachedReportIssueOptions {
    unknownWords?: 'report-all' | 'report-simple' | 'report-common-typos' | 'report-flagged' | undefined;
    validateDirectives?: boolean | undefined;
    /** The number of characters of context to show on each side of an issue. */
    showContext?: number | undefined;
}

export function toCachedLintResult(result: LintFileResult): CachedLintResult {
    return {
        processed: result.processed,
        errors: result.errors,
        configErrors: result.configErrors,
        reportIssueOptions: result.reportIssueOptions && toCachedReportIssueOptions(result.reportIssueOptions),
        issues: result.issues.map(toCachedIssue),
    };
}

export function fromCachedLintResult(filename: string, cached: CachedLintResult): LintFileResult {
    const uri = toFileURL(filename).href;
    return {
        fileInfo: { filename },
        processed: cached.processed,
        issues: cached.issues.map((issue) => fromCachedIssue(issue, uri)),
        errors: cached.errors,
        configErrors: cached.configErrors,
        elapsedTimeMs: undefined,
        cached: true,
        reportIssueOptions: cached.reportIssueOptions && fromCachedReportIssueOptions(cached.reportIssueOptions),
    };
}

function toCachedIssue(issue: Issue): CachedIssue {
    return {
        text: issue.text,
        offset: issue.offset,
        length: issue.length,
        row: issue.row,
        col: issue.col,
        line: toCachedTextOffset(issue.line),
        context: issue.context && toCachedTextOffset(issue.context),
        isFlagged: issue.isFlagged,
        suggestions: issue.suggestions,
        suggestionsEx: issue.suggestionsEx?.map(toCachedSuggestion),
        issueType: issue.issueType,
        message: issue.message,
        hasSimpleSuggestions: issue.hasSimpleSuggestions,
        hasPreferredSuggestions: issue.hasPreferredSuggestions,
    };
}

function fromCachedIssue(issue: CachedIssue, uri: string): Issue {
    return clean({
        uri,
        text: issue.text,
        offset: issue.offset,
        length: issue.length,
        row: issue.row,
        col: issue.col,
        line: fromCachedTextOffset(issue.line),
        context: issue.context && fromCachedTextOffset(issue.context),
        isFlagged: issue.isFlagged,
        suggestions: issue.suggestions,
        suggestionsEx: issue.suggestionsEx?.map(fromCachedSuggestion),
        issueType: issue.issueType,
        message: issue.message,
        hasSimpleSuggestions: issue.hasSimpleSuggestions,
        hasPreferredSuggestions: issue.hasPreferredSuggestions,
    });
}

function toCachedTextOffset({ text, offset, length }: TextOffset): CachedTextOffset {
    return { text, offset, length };
}

function fromCachedTextOffset({ text, offset, length }: CachedTextOffset): TextOffset {
    return clean({ text, offset, length });
}

function toCachedSuggestion({ word, wordAdjustedToMatchCase, isPreferred }: Suggestion): CachedSuggestion {
    return { word, wordAdjustedToMatchCase, isPreferred };
}

function fromCachedSuggestion({ word, wordAdjustedToMatchCase, isPreferred }: CachedSuggestion): Suggestion {
    return clean({ word, wordAdjustedToMatchCase, isPreferred });
}

function toCachedReportIssueOptions(options: ReportIssueOptions): CachedReportIssueOptions {
    const { unknownWords, validateDirectives, showContext } = options;
    return { unknownWords, validateDirectives, showContext };
}

function fromCachedReportIssueOptions(options: CachedReportIssueOptions): ReportIssueOptions {
    const { unknownWords, validateDirectives, showContext } = options;
    return clean({ unknownWords, validateDirectives, showContext });
}
