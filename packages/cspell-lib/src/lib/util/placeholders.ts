const placeholderStart = '${';
const placeholderEnd = '}';
const envPrefix = 'env:';
const envPlaceholderStart = placeholderStart + envPrefix;

/**
 * @returns `true` if the text holds `${`, even without a closing `}`.
 */
export function hasPlaceholder(text: string): boolean {
    return text.includes(placeholderStart);
}

/**
 * @returns `true` if the text holds `${env:`, even without a closing `}`.
 */
export function hasEnvPlaceholder(text: string): boolean {
    return text.includes(envPlaceholderStart);
}

/**
 * @returns `true` if the text starts with `${env:NAME}` and has no other `${` after it.
 */
export function isOnlyLeadingEnvPlaceholder(text: string): boolean {
    return text.startsWith(envPlaceholderStart) && !text.includes(placeholderStart, text.indexOf(placeholderEnd));
}

/**
 * Replace each `${env:NAME}` in the text with the value `lookup` returns for `NAME`.
 * Other placeholders, and a variable without a value, stay as written.
 */
export function replaceEnvPlaceholders(text: string, lookup: (variable: string) => string | undefined): string {
    return replacePlaceholders(text, (name) =>
        name.startsWith(envPrefix) ? lookup(name.slice(envPrefix.length)) : undefined,
    );
}

/**
 * Replace each `${name}` in the text with the value `lookup` returns for `name`.
 * A name without a value stays as written.
 */
export function replacePlaceholders(text: string, lookup: (name: string) => string | undefined): string {
    const startLen = placeholderStart.length;
    const parts: string[] = [];
    let lastPos = 0;
    let p = text.indexOf(placeholderStart, lastPos);
    if (p < 0) return text;
    while (p >= 0) {
        parts.push(text.substring(lastPos, p));
        lastPos = p;
        const end = text.indexOf(placeholderEnd, p);
        if (end < 0) break;
        const name = text.substring(p + startLen, end);
        parts.push(lookup(name) ?? text.substring(p, end + 1));
        lastPos = end + 1;
        p = text.indexOf(placeholderStart, lastPos);
    }
    parts.push(text.substring(lastPos));
    return parts.join('');
}

/**
 * @returns the placeholder for an environment variable, as written in a config file.
 */
export function envPlaceholder(variable: string): string {
    return envPlaceholderStart + variable + placeholderEnd;
}
