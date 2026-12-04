import { getEnv } from '../environment.js';

interface OutputStream {
    columns?: number | undefined;
}

/**
 * The width to format output for.
 * - `COLUMNS`, when it is a positive integer.
 * - Otherwise the width of the stream, if it has one.
 */
export function getOutputWidth(stream: OutputStream = process.stdout): number | undefined {
    return parseColumns(getEnv('COLUMNS')) || stream.columns || undefined;
}

function parseColumns(value: string | undefined): number | undefined {
    if (!value || !/^\s*\d+\s*$/.test(value)) return undefined;
    return Number.parseInt(value, 10) || undefined;
}
