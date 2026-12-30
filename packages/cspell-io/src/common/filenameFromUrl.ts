/**
 * Get the filename in a URL.
 *
 * The filename in a `data:` URL is its `filename` attribute, such as `data:text/plain;filename=hello.txt,Hello`.
 *
 * @param url - the URL
 * @returns the filename, or `undefined` if there isn't one or it can't be decoded.
 */
export function filenameFromUrl(url: URL): string | undefined {
    const filename = url.protocol === 'data:' ? filenameFromDataUrl(url) : url.pathname.split('/').pop();
    return filename || undefined;
}

function filenameFromDataUrl(url: URL): string | undefined {
    const [header] = url.pathname.split(',', 1);
    const filename = header.match(/;filename=([^;]*)/)?.[1];
    return filename && tryDecodeURIComponent(filename);
}

function tryDecodeURIComponent(text: string): string | undefined {
    try {
        return decodeURIComponent(text);
    } catch {
        return undefined;
    }
}
