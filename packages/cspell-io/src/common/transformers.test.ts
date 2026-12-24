import { describe, expect, test } from 'vitest';

import { encoderTransformer } from './transformers.js';

describe('encoderTransformer', () => {
    test.each`
        str                               | encoding     | expected
        ${''}                             | ${undefined} | ${''}
        ${'1|2| |3|4'}                    | ${undefined} | ${'31|32|20|33|34'}
        ${'1|2| |3|4'}                    | ${'utf8'}    | ${'31|32|20|33|34'}
        ${'é|😀'}                         | ${'utf8'}    | ${'c3a9|f09f9880'}
        ${'1|2| |3|4'}                    | ${'utf16le'} | ${'fffe3100|3200|2000|3300|3400'}
        ${'1|2| |3|4'}                    | ${'utf16be'} | ${'feff0031|0032|0020|0033|0034'}
        ${'é|😀'}                         | ${'utf16be'} | ${'feff00e9|d83dde00'}
        ${'MTIz|NA=='}                    | ${'base64'}  | ${'313233|34'}
        ${'feff0031|0032|0020|0033|0034'} | ${'hex'}     | ${'feff0031|0032|0020|0033|0034'}
    `('encode $str as $encoding', async ({ str, encoding, expected }) => {
        const chunks: string[] = str.split('|');
        expect(await toHex(encoderTransformer(chunks, encoding))).toEqual(expected);
        expect(await toHex(encoderTransformer(toAsync(chunks), encoding))).toEqual(expected);
    });
});

async function toHex(chunks: AsyncIterable<ArrayBufferView> | Iterable<ArrayBufferView>): Promise<string> {
    const hex: string[] = [];
    for await (const chunk of chunks) {
        hex.push(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).toString('hex'));
    }
    return hex.join('|');
}

async function* toAsync<T>(values: Iterable<T>): AsyncIterable<T> {
    yield* values;
}
