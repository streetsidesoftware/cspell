/**
 * A path in a config file that can't be used. The class names the kind of problem.
 */
export abstract class FilePathError extends Error {
    /**
     * @param rawPath - the path before placeholder substitution. It never holds the value of an environment variable.
     * @param reason - what is wrong with the path.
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

export class EnvNotSetError extends FilePathError {
    override name = 'EnvNotSetError';

    /**
     * @param rawPath - the path before placeholder substitution.
     * @param variables - the names of the environment variables that aren't set.
     */
    constructor(
        rawPath: string,
        readonly variables: string[],
    ) {
        super(rawPath, `${listEnvVariables(variables)} ${variables.length === 1 ? 'is' : 'are'} not set`);
    }
}

/** The runtime doesn't allow reading the variables. Deno can refuse. */
export class EnvNoAccessError extends FilePathError {
    override name = 'EnvNoAccessError';

    /**
     * @param rawPath - the path before placeholder substitution.
     * @param variables - the names of the environment variables that can't be read.
     */
    constructor(
        rawPath: string,
        readonly variables: string[],
    ) {
        super(rawPath, `no access to ${listEnvVariables(variables)}`);
    }
}

/** A path written as a URL holds an environment variable. */
export class EnvInUrlError extends FilePathError {
    override name = 'EnvInUrlError';

    constructor(rawPath: string) {
        super(rawPath, 'environment variables are not allowed in a path written as a URL');
    }
}

/** A path that gets no substitution holds an environment variable. */
export class EnvOutsideLocalConfigError extends FilePathError {
    override name = 'EnvOutsideLocalConfigError';

    constructor(rawPath: string) {
        super(rawPath, 'environment variables are only allowed in a local config file');
    }
}

/** A variable made the path a URL, and another placeholder would be replaced inside it. */
export class PlaceholderInUrlError extends FilePathError {
    override name = 'PlaceholderInUrlError';

    constructor(rawPath: string) {
        super(rawPath, 'placeholders are not allowed inside a URL');
    }
}

export class InvalidUrlError extends FilePathError {
    override name = 'InvalidUrlError';

    constructor(rawPath: string) {
        super(rawPath, 'not a valid URL');
    }
}

export class FileNotFoundError extends FilePathError {
    override name = 'FileNotFoundError';

    constructor(rawPath: string) {
        super(rawPath, 'not found');
    }
}

function listEnvVariables(names: string[]): string {
    const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(names.map((name) => `"${name}"`));
    return `environment variable${names.length === 1 ? '' : 's'} ${list}`;
}
