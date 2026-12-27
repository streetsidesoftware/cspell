import { once } from 'node:events';
import type { OutgoingHttpHeaders, Server } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface TestRoute {
    /** @default 200 */
    status?: number;
    headers?: OutgoingHttpHeaders;
    body?: string | Uint8Array;
}

export interface TestHttpServer {
    /** Get the URL of a path on the server, such as `/words.txt`. */
    url(path: string): URL;
    close(): Promise<void>;
}

/**
 * Start an HTTP server on this machine, so tests can use the real `fetch` without the internet.
 * @param routes - the response for each path. All other paths respond with a 404.
 */
export async function startTestHttpServer(routes: Record<string, TestRoute>): Promise<TestHttpServer> {
    const server = createServer((req, res) => {
        const { status = 200, headers, body } = routes[req.url || ''] || { status: 404 };
        res.writeHead(status, headers);
        res.end(req.method === 'HEAD' ? undefined : body);
    });
    const origin = await listen(server);

    return {
        url: (path) => new URL(path, origin),
        close: () => close(server),
    };
}

/** Get a URL that refuses connections, because nothing listens on its port. */
export async function getUnreachableUrl(): Promise<URL> {
    const server = createServer();
    const origin = await listen(server);
    await close(server);
    return new URL(origin);
}

async function listen(server: Server): Promise<string> {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port}/`;
}

async function close(server: Server): Promise<void> {
    const closed = once(server, 'close');
    server.close();
    // `fetch` keeps connections open for reuse.
    server.closeAllConnections();
    await closed;
}
