import type { CSpellReporter, Issue, ProgressItem, RunResult } from '@cspell/cspell-types';

export interface InMemoryResult {
    log: string[];
    issues: Issue[];
    runResult: RunResult | undefined;
}

/**
 * Reporter that keeps what is reported in memory, so that code can read it after a run.
 */
export class InMemoryReporter implements CSpellReporter, InMemoryResult {
    log: string[] = [];
    errors: Error[] = [];
    issueCount = 0;
    errorCount = 0;
    debugCount = 0;
    infoCount = 0;
    warningCount = 0;
    progressCount = 0;
    issues: Issue[] = [];
    runResult: RunResult | undefined;

    issue(issue: Issue): void {
        this.issues.push(issue);
        this.issueCount += 1;
        const { uri, row, col, text } = issue;
        this.log.push(`Issue: ${uri}[${row}, ${col}]: Unknown word: ${text}`);
    }

    error(message: string, error: Error): void {
        this.errorCount += 1;
        this.errors.push(error);
        this.log.push(`Error: ${message} ${error.toString()}`);
    }

    info(message: string): void {
        this.infoCount += 1;
        this.log.push(`Info: ${message}`);
    }

    warning(message: string): void {
        this.warningCount += 1;
        this.log.push(`Warning: ${message}`);
    }

    debug(message: string): void {
        this.debugCount += 1;
        this.log.push(`Debug: ${message}`);
    }

    progress(p: ProgressItem): void {
        this.progressCount += 1;
        this.log.push(`Progress: ${p.type} ${p.fileNum} ${p.fileCount} ${p.filename}`);
    }

    result(r: RunResult): void {
        this.runResult = r;
    }

    dump(): InMemoryResult {
        return { log: this.log, issues: this.issues, runResult: this.runResult };
    }

    get features() {
        return {
            issueType: true,
        };
    }
}
