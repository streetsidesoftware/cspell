import { ErrorWithUrlCleaned } from '../ErrorWithUrl.js';

export class ParseError extends ErrorWithUrlCleaned {
    constructor(url: URL, reason = 'Unable to parse', options?: ErrorOptions) {
        super(`${reason} ${url.href}`, url, options);
    }
}

export class SerializeError extends ErrorWithUrlCleaned {
    constructor(url: URL) {
        super(`Unable to serialize config file: ${url.href}`, url);
    }
}

export function assertParsed<T>(
    value: unknown,
    isValid: (value: unknown) => value is T,
    url: URL,
    reason?: string,
): asserts value is T {
    if (!isValid(value)) throw new ParseError(url, reason);
}
