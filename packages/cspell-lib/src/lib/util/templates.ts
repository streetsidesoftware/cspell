/**
 * Replace each `${name}` in a template with the value `lookup` returns for `name`.
 * A name without a value stays as written.
 */
export function replaceTemplate(template: string, lookup: (name: string) => string | undefined): string {
    const templateStart = '${';
    const tLen = templateStart.length;
    const templateEnd = '}';
    const parts: string[] = [];
    let lastPos = 0;
    let p = template.indexOf(templateStart, lastPos);
    if (p < 0) return template;
    while (p >= 0) {
        parts.push(template.substring(lastPos, p));
        lastPos = p;
        const end = template.indexOf(templateEnd, p);
        if (end < 0) break;
        const name = template.substring(p + tLen, end);
        parts.push(lookup(name) ?? template.substring(p, end + 1));
        lastPos = end + 1;
        p = template.indexOf(templateStart, lastPos);
    }
    parts.push(template.substring(lastPos));
    return parts.join('');
}
