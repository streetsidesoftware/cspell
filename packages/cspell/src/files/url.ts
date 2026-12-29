export function isOnHostOf(url: URL, base: URL): boolean {
    return url.protocol === base.protocol && url.host === base.host;
}
