import { envPlaceholder } from './placeholders.js';

/**
 * A path in a config file that can't be used.
 */
export class FilePathError extends Error {
    override name = 'FilePathError';

    /**
     * @param rawPath - the path before placeholder substitution. It never holds the value of an environment variable.
     * @param reason - why the path can't be used.
     */
    constructor(
        readonly rawPath: string,
        reason: string,
    ) {
        super(reason);
    }

    /** `JSON.stringify` leaves out the message of an `Error`. */
    toJSON(): object {
        return { ...this, name: this.name, message: this.message };
    }
}

/**
 * An environment variable in a path that couldn't be replaced.
 */
export interface PlaceholderIssue {
    /** The name of the environment variable. */
    readonly name: string;
    readonly issue: 'notSet' | 'noAccess';
}

/**
 * A path whose placeholders couldn't be replaced.
 */
export class PlaceholderSubstitutionError extends FilePathError {
    override name = 'PlaceholderSubstitutionError';

    /**
     * @param rawPath - the path before placeholder substitution.
     * @param issues - each placeholder that couldn't be replaced, once.
     */
    constructor(
        rawPath: string,
        readonly issues: readonly PlaceholderIssue[],
    ) {
        super(rawPath, issues.map(formatPlaceholderIssue).join(', '));
    }
}

export function formatPlaceholderIssue(issue: PlaceholderIssue): string {
    return `"${envPlaceholder(issue.name)}" - ${issue.issue === 'notSet' ? 'not set' : 'no access'}`;
}
