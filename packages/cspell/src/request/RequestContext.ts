import { toFileDirURL } from '@cspell/url';

/**
 * What one API request, such as a call to `lint`, sets for loading its config files.
 *
 * It holds only plain values, which can be copied to another thread. A `URL` can't be, so the root is an href.
 */
export interface RequestContext {
    /** The root folder: the given root, or else the current folder. */
    readonly rootHref: string;
    /** The root was given, with `--root` or `CSPELL_ROOT`. */
    readonly isRootGiven: boolean;
    readonly legacyGlobBehavior: boolean | undefined;
    readonly envSubstitution: boolean | undefined;
}

/**
 * The context of a request that sets nothing. Its root is the current folder.
 */
export function createDefaultRequestContext(): RequestContext {
    return {
        rootHref: toFileDirURL(process.cwd()).href,
        isRootGiven: false,
        legacyGlobBehavior: undefined,
        envSubstitution: undefined,
    };
}
