import { cleanUrl } from '@cspell/url';

/**
 * An error about a URL. The URL is not enumerable, so a display of the error leaves it out.
 */
export class ErrorWithUrl extends Error {
    declare readonly url: URL;

    constructor(message: string, url: URL, options?: ErrorOptions) {
        super(message, options);
        Object.defineProperty(this, 'url', { value: url });
    }
}

/**
 * An error about a URL whose message names it by `url.href`. The message shows the URL without its user name,
 * password, query or fragment.
 */
export class ErrorWithUrlCleaned extends ErrorWithUrl {
    constructor(message: string, url: URL, options?: ErrorOptions) {
        super(message.replaceAll(url.href, cleanUrl(url).href), url, options);
    }
}
