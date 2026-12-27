import { describe, expect, test } from 'vitest';

import type { TestHttpServer } from './testHttpServer.js';
import { getUnreachableUrl, startTestHttpServer } from './testHttpServer.js';

describe('testHttpServer', () => {
    test.each`
        path              | method    | status | etag         | body
        ${'/hello.txt'}   | ${'GET'}  | ${200} | ${'"hello"'} | ${'hello'}
        ${'/hello.txt'}   | ${'HEAD'} | ${200} | ${'"hello"'} | ${''}
        ${'/unavailable'} | ${'GET'}  | ${503} | ${null}      | ${''}
        ${'/not-found'}   | ${'GET'}  | ${404} | ${null}      | ${''}
    `('$method $path', async ({ path, method, status, etag, body }) => {
        await using server = await startServer();
        const response = await fetch(server.url(path), { method });
        expect(response.status).toBe(status);
        expect(response.headers.get('etag')).toBe(etag);
        expect(await response.text()).toBe(body);
    });

    test('nothing can connect after the server is disposed', async () => {
        let url: URL;
        {
            await using server = await startServer();
            url = server.url('/hello.txt');
            expect((await fetch(url)).status).toBe(200);
        }
        await expect(fetch(url)).rejects.toThrow();
    });

    test('getUnreachableUrl refuses connections', async () => {
        await expect(fetch(await getUnreachableUrl())).rejects.toHaveProperty('cause.code', 'ECONNREFUSED');
    });
});

function startServer(): Promise<TestHttpServer> {
    return startTestHttpServer({
        '/hello.txt': { headers: { etag: '"hello"' }, body: 'hello' },
        '/unavailable': { status: 503 },
    });
}
