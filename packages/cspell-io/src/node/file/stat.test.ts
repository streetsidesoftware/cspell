import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import type { TestHttpServer } from '../../test/testHttpServer.js';
import { startTestHttpServer } from '../../test/testHttpServer.js';
import { getStat, getStatSync } from './stat.js';

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe('stat', () => {
    let server: TestHttpServer;

    beforeAll(async () => {
        server = await startTestHttpServer({
            '/etag.txt': { headers: { etag: 'W/"abc"', 'content-length': 12 } },
            '/no-etag.txt': { headers: { 'content-length': 12 } },
            '/unavailable': { status: 503 },
        });
    });

    afterAll(() => server.close());

    test('getStat file', async () => {
        const r = await getStat(__filename);
        expect(r).toEqual(oc({ mtimeMs: expect.any(Number) }));
    });

    test.each`
        path              | expected
        ${'/etag.txt'}    | ${{ eTag: 'W/"abc"', mtimeMs: 0, size: -1 }}
        ${'/no-etag.txt'} | ${{ eTag: undefined, mtimeMs: 0, size: 12 }}
    `('getStat http $path', async ({ path, expected }) => {
        const r = await getStat(server.url(path).href);
        expect(r).toEqual(expected);
    });

    test('getStat file not found', async () => {
        const r = await getStat(join(__dirname, 'not-found.nf'));
        expect(r).toEqual(oc({ code: 'ENOENT' }));
    });

    test.each`
        path              | expected
        ${'/not-found'}   | ${oc({ message: 'URL not found.', code: 'ENOENT' })}
        ${'/unavailable'} | ${oc({ message: 'Fatal Error' })}
    `('getStat http with error $path', async ({ path, expected }) => {
        const r = await getStat(server.url(path).href);
        expect(r).toEqual(expected);
    });

    test.each`
        url           | expected
        ${__filename} | ${oc({ mtimeMs: expect.any(Number) })}
    `('getStatSync $url', ({ url, expected }) => {
        const r = getStatSync(url);
        expect(r).toEqual(expected);
    });

    test.each`
        url                                | expected
        ${'https://www.google.com/404'}    | ${oc({ code: 'ENOENT' })}
        ${join(__dirname, 'not-found.nf')} | ${oc({ code: 'ENOENT' })}
    `('getStatSync with error $url', ({ url, expected }) => {
        const r = getStatSync(url);
        expect(r).toEqual(expected);
    });
});
