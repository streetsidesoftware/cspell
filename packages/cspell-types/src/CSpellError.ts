/**
 * An error or warning that can name the file or URL it is about.
 */
export interface CSpellError extends Error {
    /**
     * The file or URL the problem is about, as it was given.
     * Remove any user name, password, query or fragment before showing it.
     */
    readonly url?: URL | undefined;
}
