import { once } from 'node:events';
import type { OutgoingHttpHeaders } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * A URL that refuses connections, because nothing listens on its port.
 *
 * `fetch` blocks many low ports, such as 1 and 9, without trying to connect. It allows port 2.
 */
export const unreachableUrl: URL = new URL('http://127.0.0.1:2/');

export interface TestRoute {
    /** @default 200 */
    status?: number;
    headers?: OutgoingHttpHeaders;
    body?: string | Uint8Array;
}

export interface TestHttpServer extends AsyncDisposable {
    /** Get the URL of a path on the server, such as `/words.txt`. */
    url(path: string): URL;
}

/**
 * Start an HTTP server on this machine, so tests can use the real `fetch` without the internet.
 *
 * Declare it with `await using`, so it closes at the end of the test.
 * @param routes - the response for each path. All other paths respond with a 404.
 */
export async function startTestHttpServer(routes: Record<string, TestRoute>): Promise<TestHttpServer> {
    const server = createServer((req, res) => {
        const { status = 200, headers, body } = routes[req.url || ''] || { status: 404 };
        res.writeHead(status, headers);
        res.end(body);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;

    return {
        url: (path) => new URL(path, `http://127.0.0.1:${port}/`),
        [Symbol.asyncDispose]: () => server[Symbol.asyncDispose](),
    };
}
