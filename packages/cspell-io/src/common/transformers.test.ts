import { describe, expect, test } from 'vitest';

import { encoderTransformer } from './transformers.js';

describe('encoderTransformer', () => {
    // cspell:ignore SGFwcHkgTmV3IFllYXI
    test.each`
        str                       | encoding     | expected
        ${''}                     | ${undefined} | ${''}
        ${'1|2| |3|é'}            | ${undefined} | ${'31|32|20|33|c3a9'}
        ${'1|2| |3|é'}            | ${'utf8'}    | ${'31|32|20|33|c3a9'}
        ${'1|2| |3|4'}            | ${'utf16le'} | ${'fffe3100|3200|2000|3300|3400'}
        ${'1|2| |3|4'}            | ${'utf16be'} | ${'feff0031|0032|0020|0033|0034'}
        ${'SGFwcHkgTmV3IFllYXI='} | ${'base64'}  | ${'4861707079204e65772059656172'}
        ${'feff0031|0032'}        | ${'hex'}     | ${'feff0031|0032'}
    `('$str, $encoding', async ({ str, encoding, expected }) => {
        const chunks: string[] = str.split('|');
        expect(await toHex(encoderTransformer(chunks, encoding))).toBe(expected);
        expect(await toHex(encoderTransformer(toAsync(chunks), encoding))).toBe(expected);
    });
});

async function toHex(chunks: ReturnType<typeof encoderTransformer>): Promise<string> {
    const parts: string[] = [];
    for await (const chunk of chunks) {
        parts.push(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).toString('hex'));
    }
    return parts.join('|');
}

async function* toAsync<T>(values: Iterable<T>): AsyncIterable<T> {
    yield* values;
}
