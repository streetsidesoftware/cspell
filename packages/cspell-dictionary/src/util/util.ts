export function isDefined<T>(v: T | undefined): v is T {
    return v !== undefined;
}

export function sourceUrl(source: string | URL | undefined): URL | undefined {
    return source instanceof URL ? source : undefined;
}
