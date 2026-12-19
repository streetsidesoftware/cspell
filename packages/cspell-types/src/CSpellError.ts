/**
 * An error or warning that can name the file or URL it is about.
 */
export interface CSpellError extends Error {
    /**
     * The URL of the file the problem is about, or its `href`, as it was given.
     * Remove any user name, password, query or fragment before showing it.
     */
    readonly url?: string | URL | undefined;
}
