/**
 * Get the filename in a URL.
 *
 * @param url - the URL
 * @returns the filename, or `undefined` if there isn't one, such as in a `data:` URL.
 */
export function filenameFromUrl(url: URL): string | undefined {
    return (url.protocol !== 'data:' && url.pathname.split('/').pop()) || undefined;
}
