import { AssertionError } from './errors.js';

export function assert(value: unknown, message?: string): asserts value {
    if (!value) {
        throw new AssertionError(message ?? 'Assertion failed');
    }
}

/** Throw an `ErrorClass`, created with `args`, when `value` is falsy. */
export function assertWithError<Args extends unknown[]>(
    value: unknown,
    ErrorClass: new (...args: Args) => Error,
    ...args: Args
): asserts value {
    if (!value) {
        throw new ErrorClass(...args);
    }
}
