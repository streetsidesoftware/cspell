import { gzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import { gunzip } from './gunzip.js';
import { gunzip as gunzipBrowser } from './gunzipBrowser.js';

const encoder = new TextEncoder();
const sampleSmall = encoder.encode('This is some text that will be compressed using gzip');
const sampleLarge = encoder.encode(Array.from({ length: 50_000 }, (_, i) => `word${i}`).join('\n'));

// Vitest reports an unhandled rejection as a failure, so these also show that every error reaches the caller.
describe.each`
    version      | unzip
    ${'default'} | ${gunzip}
    ${'browser'} | ${gunzipBrowser}
`('gunzip, $version version', ({ unzip }: { unzip: typeof gunzip }) => {
    test.each`
        name       | data
        ${'empty'} | ${new Uint8Array()}
        ${'small'} | ${sampleSmall}
        ${'large'} | ${sampleLarge}
    `('unzip $name', async ({ data }) => {
        expect(await unzip(gzipSync(data))).toEqual(data);
    });

    test('unzip a view into a larger buffer', async () => {
        const zipped = gzipSync(sampleSmall);
        const padded = new Uint8Array(zipped.length + 20);
        padded.set(zipped, 10);
        expect(await unzip(padded.subarray(10, 10 + zipped.length))).toEqual(sampleSmall);
    });

    test.each`
        name              | data
        ${'no data'}      | ${new Uint8Array()}
        ${'not gzip'}     | ${sampleSmall}
        ${'cut short'}    | ${gzipSync(sampleLarge).subarray(0, 10_000)}
        ${'wrong length'} | ${withWrongLength(gzipSync(sampleSmall))}
    `('reject damaged data: $name', async ({ data }) => {
        await expect(unzip(data)).rejects.toThrow();
    });
});

describe('several gzip members', () => {
    const data = Buffer.concat([gzipSync('one '), gzipSync('two')]);

    test('the default version joins them', async () => {
        expect(await gunzip(data)).toEqual(encoder.encode('one two'));
    });

    test('the browser version rejects them', async () => {
        await expect(gunzipBrowser(data)).rejects.toThrow();
    });
});

function withWrongLength(zipped: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
    const data = new Uint8Array(zipped);
    data[data.length - 4] ^= 0xff;
    return data;
}
