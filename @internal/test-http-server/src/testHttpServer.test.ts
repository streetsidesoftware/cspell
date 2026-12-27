import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import type { TestHttpServer } from './testHttpServer.js';
import { getUnreachableUrl, startTestHttpServer } from './testHttpServer.js';

describe('testHttpServer', () => {
    let server: TestHttpServer;

    beforeAll(async () => {
        server = await startTestHttpServer({
            '/hello.txt': { headers: { etag: '"hello"' }, body: 'hello' },
            '/unavailable': { status: 503 },
        });
    });

    afterAll(() => server.close());

    test.each`
        path              | method    | status | etag         | body
        ${'/hello.txt'}   | ${'GET'}  | ${200} | ${'"hello"'} | ${'hello'}
        ${'/hello.txt'}   | ${'HEAD'} | ${200} | ${'"hello"'} | ${''}
        ${'/unavailable'} | ${'GET'}  | ${503} | ${null}      | ${''}
        ${'/not-found'}   | ${'GET'}  | ${404} | ${null}      | ${''}
    `('$method $path', async ({ path, method, status, etag, body }) => {
        const response = await fetch(server.url(path), { method });
        expect(response.status).toBe(status);
        expect(response.headers.get('etag')).toBe(etag);
        expect(await response.text()).toBe(body);
    });

    test('nothing can connect after the server is closed', async () => {
        const otherServer = await startTestHttpServer({ '/': {} });
        expect((await fetch(otherServer.url('/'))).status).toBe(200);
        await otherServer.close();
        await expect(fetch(otherServer.url('/'))).rejects.toThrow();
    });

    test('getUnreachableUrl refuses connections', async () => {
        await expect(fetch(await getUnreachableUrl())).rejects.toHaveProperty('cause.code', 'ECONNREFUSED');
    });
});
