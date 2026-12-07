/**
 * A problem found with a filename, such as an environment variable in it that is not set.
 */
export interface ResolveFileError extends Error {
    /**
     * The filename the problem is in, as resolved. A `${env:NAME}` that could not be filled in stays as written.
     */
    readonly filename: string;
    /**
     * The filename as written in the config file. Show this form to people: it never holds the value of an
     * environment variable.
     */
    readonly rawFilename: string;
}

/**
 * Each kind of problem builds its own message.
 */
export abstract class FilePathError extends Error implements ResolveFileError {
    constructor(
        message: string,
        readonly filename: string,
        readonly rawFilename: string,
    ) {
        super(message);
    }

    /** `JSON.stringify` leaves the message of an `Error` out. */
    toJSON(): object {
        return { ...this, name: this.name, message: this.message };
    }
}

export class EnvNotSetError extends FilePathError {
    override name = 'EnvNotSetError';

    constructor(
        readonly variables: string[],
        filename: string,
        rawFilename: string,
    ) {
        super(`${listEnvVariables(variables)} ${variables.length === 1 ? 'is' : 'are'} not set`, filename, rawFilename);
    }
}

/** The runtime does not allow reading the variables. Deno can refuse. */
export class EnvNoAccessError extends FilePathError {
    override name = 'EnvNoAccessError';

    constructor(
        readonly variables: string[],
        filename: string,
        rawFilename: string,
    ) {
        super(`no access to ${listEnvVariables(variables)}`, filename, rawFilename);
    }
}

export class InvalidUrlError extends FilePathError {
    override name = 'InvalidUrlError';

    constructor(filename: string, rawFilename: string) {
        super('not a valid URL', filename, rawFilename);
    }
}

export class FileNotFoundError extends FilePathError {
    override name = 'FileNotFoundError';

    constructor(filename: string, rawFilename: string) {
        super('not found', filename, rawFilename);
    }
}

function listEnvVariables(names: string[]): string {
    const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(names.map((name) => `"${name}"`));
    return `environment variable${names.length === 1 ? '' : 's'} ${list}`;
}
