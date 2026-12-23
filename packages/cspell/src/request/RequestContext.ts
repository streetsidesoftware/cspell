/**
 * What one API request, such as a call to `lint`, sets for loading its config files.
 *
 * Only plain values, so the context can be sent to a worker thread. That is why the root is an href and not a `URL`.
 */
export interface RequestContext {
    /** The root folder: the given root, or else the current folder. */
    readonly rootHref: string;
    /** The root was given, with `--root` or `CSPELL_ROOT`. */
    readonly isRootGiven: boolean;
    readonly legacyGlobBehavior: boolean | undefined;
    readonly envSubstitution: boolean | undefined;
}
