import { gzipSync } from 'node:zlib';

import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import type { TestHttpServer } from '../../test/testHttpServer.js';
import { getUnreachableUrl, startTestHttpServer } from '../../test/testHttpServer.js';
import { fetchHead, fetchURL } from './fetch.js';

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

const words = 'one\ntwo\nthree\n';
const wordsGz = gzipSync(words);

describe('fetch', () => {
    let server: TestHttpServer;

    beforeAll(async () => {
        server = await startTestHttpServer({
            '/words.txt': { headers: { etag: '"words"' }, body: words },
            '/compressed-response.txt': { headers: { 'content-encoding': 'gzip' }, body: wordsGz },
            '/words.txt.gz': { headers: { 'content-type': 'application/octet-stream' }, body: wordsGz },
            '/redirect': { status: 302, headers: { location: '/words.txt' } },
            '/forbidden': { status: 403 },
            '/unavailable': { status: 503 },
        });
    });

    afterAll(() => server.close());

    test.each`
        path
        ${'/words.txt'}
        ${'/redirect'}
    `('fetchHead $path', async ({ path }) => {
        const url = server.url(path);
        expect((await fetchHead(url)).get('etag')).toBe('"words"');
        expect((await fetchHead(url.href)).get('etag')).toBe('"words"');
    });

    test.each`
        path                          | expected
        ${'/words.txt'}               | ${Buffer.from(words)}
        ${'/redirect'}                | ${Buffer.from(words)}
        ${'/compressed-response.txt'} | ${Buffer.from(words)}
        ${'/words.txt.gz'}            | ${wordsGz}
    `('fetchURL $path', async ({ path, expected }) => {
        const content = await fetchURL(server.url(path));
        expect(Buffer.from(content)).toEqual(expected);
    });

    test.each`
        path              | expected
        ${'/not-found'}   | ${{ message: 'URL not found.', code: 'ENOENT', status: 404 }}
        ${'/forbidden'}   | ${{ message: 'Permission denied.', code: 'EACCES', status: 403 }}
        ${'/unavailable'} | ${{ message: 'Fatal Error', code: 'ECONNREFUSED', status: 503 }}
    `('error response $path', async ({ path, expected }) => {
        const url = server.url(path);
        await expect(fetchHead(url)).rejects.toEqual(oc(expected));
        await expect(fetchURL(url)).rejects.toEqual(oc(expected));
    });

    test('server cannot be reached', async () => {
        const url = await getUnreachableUrl();
        const expected = oc({
            message: expect.stringContaining('connect ECONNREFUSED'),
            code: 'ECONNREFUSED',
            status: undefined,
        });
        await expect(fetchHead(url)).rejects.toEqual(expected);
        await expect(fetchURL(url)).rejects.toEqual(expected);
    });

    test('abort', async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(fetchURL(server.url('/words.txt'), controller.signal)).rejects.toThrowError(
            'This operation was aborted',
        );
    });
});
