import type { Issue, ReportIssueOptions, TextOffset } from '@cspell/cspell-types';
import { toFileURL } from '@cspell/url';

import type { LintFileResult } from '../../reporters/index.js';
import { extractContext } from '../../util/extractContext.js';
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
    issues: CachedIssue[];
}

/**
 * An issue as stored in the cache file, without its `uri`.
 */
export interface CachedIssue {
    text: string;
    offset: number;
    length?: number | undefined;
    row: number;
    line: CachedLine;
    isFlagged?: boolean | undefined;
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

export interface CachedLine {
    /** The text is left out when it matches the document's text at `offset`. */
    text?: string | undefined;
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
    const documentText = result.fileInfo.text;
    return {
        processed: result.processed,
        errors: result.errors,
        configErrors: result.configErrors,
        reportIssueOptions: result.reportIssueOptions && toCachedReportIssueOptions(result.reportIssueOptions),
        issues: result.issues.map((issue) => toCachedIssue(issue, documentText)),
    };
}

/**
 * Tells whether restoring the result needs the document's text.
 * It does when the cache left out the text of a line.
 */
export function needsDocumentText(cached: CachedLintResult): boolean {
    return cached.issues.some((issue) => issue.line.text === undefined);
}

/**
 * @param documentText - the text of the unchanged document, used when {@link needsDocumentText} is true.
 * @param showContext - the number of characters of context to show on each side of an issue, `0` for none.
 */
export function fromCachedLintResult(
    filename: string,
    cached: CachedLintResult,
    documentText: string,
    showContext: number,
): LintFileResult {
    const uri = toFileURL(filename).href;
    return {
        fileInfo: { filename },
        processed: cached.processed,
        issues: cached.issues.map((issue) => fromCachedIssue(issue, uri, documentText, showContext)),
        errors: cached.errors,
        configErrors: cached.configErrors,
        elapsedTimeMs: undefined,
        cached: true,
        reportIssueOptions: cached.reportIssueOptions && fromCachedReportIssueOptions(cached.reportIssueOptions),
    };
}

function toCachedIssue(issue: Issue, documentText: string | undefined): CachedIssue {
    return {
        text: issue.text,
        offset: issue.offset,
        length: issue.length,
        row: issue.row,
        line: toCachedLine(issue.line, documentText),
        isFlagged: issue.isFlagged,
        suggestionsEx: issue.suggestionsEx?.map(toCachedSuggestion),
        issueType: issue.issueType,
        message: issue.message,
        hasSimpleSuggestions: issue.hasSimpleSuggestions,
        hasPreferredSuggestions: issue.hasPreferredSuggestions,
    };
}

function fromCachedIssue(issue: CachedIssue, uri: string, documentText: string, showContext: number): Issue {
    const { text, offset } = issue;
    const line = fromCachedLine(issue.line, documentText);
    const suggestionsEx = issue.suggestionsEx?.map(fromCachedSuggestion);
    return clean({
        uri,
        text,
        offset,
        length: issue.length,
        row: issue.row,
        col: offset - line.offset + 1,
        line,
        context: showContext ? extractContext({ line, offset, text }, showContext) : undefined,
        isFlagged: issue.isFlagged,
        suggestions: suggestionsEx?.map((s) => s.word),
        suggestionsEx,
        issueType: issue.issueType,
        message: issue.message,
        hasSimpleSuggestions: issue.hasSimpleSuggestions,
        hasPreferredSuggestions: issue.hasPreferredSuggestions,
    });
}

function toCachedLine(line: TextOffset, documentText: string | undefined): CachedLine {
    const docLength = line.length ?? line.text.length;
    if (docLength === line.text.length && documentText?.startsWith(line.text, line.offset)) {
        return { offset: line.offset, length: docLength };
    }
    return { text: line.text, offset: line.offset, length: line.length };
}

function fromCachedLine(line: CachedLine, documentText: string): TextOffset {
    if (line.text === undefined) {
        return { text: documentText.slice(line.offset, line.offset + (line.length ?? 0)), offset: line.offset };
    }
    return clean({ text: line.text, offset: line.offset, length: line.length });
}

function toCachedSuggestion(suggestion: Suggestion): CachedSuggestion {
    return {
        word: suggestion.word,
        wordAdjustedToMatchCase: suggestion.wordAdjustedToMatchCase,
        isPreferred: suggestion.isPreferred,
    };
}

function fromCachedSuggestion(suggestion: CachedSuggestion): Suggestion {
    return clean({
        word: suggestion.word,
        wordAdjustedToMatchCase: suggestion.wordAdjustedToMatchCase,
        isPreferred: suggestion.isPreferred,
    });
}

function toCachedReportIssueOptions(options: ReportIssueOptions): CachedReportIssueOptions {
    const { unknownWords, validateDirectives, showContext } = options;
    return { unknownWords, validateDirectives, showContext };
}

function fromCachedReportIssueOptions(options: CachedReportIssueOptions): ReportIssueOptions {
    const { unknownWords, validateDirectives, showContext } = options;
    return clean({ unknownWords, validateDirectives, showContext });
}
