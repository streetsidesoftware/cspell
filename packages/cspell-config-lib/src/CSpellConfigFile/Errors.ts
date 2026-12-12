import { cleanUrl } from '@cspell/url';

export class ParseError extends Error {
    constructor(
        readonly url: URL,
        reason = 'Unable to parse',
        options?: ErrorOptions,
    ) {
        super(`${reason} ${cleanUrl(url).href}`, options);
    }
}

export class SerializeError extends Error {
    constructor(readonly url: URL) {
        super(`Unable to serialize config file: ${cleanUrl(url).href}`);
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
