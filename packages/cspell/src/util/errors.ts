import { format } from 'node:util';
export class CheckFailed extends Error {
    constructor(
        message: string,
        readonly exitCode: number = 1,
    ) {
        super(message);
    }
}

export class ApplicationError extends Error {
    constructor(
        message: string,
        readonly exitCode: number = 1,
        readonly cause?: Error | undefined,
    ) {
        super(message);
    }
}

/**
 * Thrown when a config file, or a file it imports, cannot be read.
 */
export class ConfigReadError extends ApplicationError {
    constructor(readonly errors: Error[]) {
        super(errors.map((e) => e.message).join('\n'));
    }
}

export class IOError extends ApplicationError {
    constructor(
        message: string,
        readonly cause: NodeError,
    ) {
        super(message, undefined, cause);
    }

    get code(): string | undefined {
        return this.cause.code;
    }

    isNotFound(): boolean {
        return this.cause.code === 'ENOENT';
    }
}

/**
 * Throw an error of the given class, created with `args`, when the value is falsy.
 */
export function assertOrThrow<Args extends unknown[]>(
    value: unknown,
    ErrorClass: new (...args: Args) => Error,
    ...args: Args
): asserts value {
    if (!value) throw new ErrorClass(...args);
}

/**
 * For a user's mistake: the CLI prints only the message, with no stack.
 */
export function applicationAssert(value: unknown, message: string): asserts value {
    assertOrThrow(value, ApplicationError, message);
}

/**
 * For a mistake in cspell's own code: the CLI prints the error with its stack.
 *
 * Never use it for anything a user can cause.
 */
export function internalAssert(value: unknown, message: string): asserts value {
    assertOrThrow(value, Error, message);
}

export function toError(e: unknown): NodeError {
    if (isError(e)) return e;
    if (isErrorLike(e)) {
        const ex: NodeError = new Error(e.message, { cause: e });
        if (e.code !== undefined) ex.code = e.code;
        return ex;
    }
    const message = format(e);
    return new Error(message);
}

export function isError(e: unknown): e is NodeError {
    return e instanceof Error;
}

export function isErrorLike(e: unknown): e is NodeError {
    if (e instanceof Error) return true;
    if (!e || typeof e !== 'object') return false;
    const ex = <Error>e;
    return typeof ex.message === 'string';
}

export function toApplicationError(e: unknown, message?: string): ApplicationError {
    if (e instanceof ApplicationError && !message) return e;
    const err = toError(e);
    return new ApplicationError(message ?? err.message, undefined, err);
}

export interface NodeError extends Error {
    code?: string;
    toString?: () => string;
}
