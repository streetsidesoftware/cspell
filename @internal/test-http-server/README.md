# `@internal/test-http-server`

An HTTP server for tests. It runs on the local machine, so tests can use the real `fetch` without the internet.

It's a dev dependency of the repo root. Tests in any package can import it without adding it to their `package.json`.

## Start a server

Each test starts its own server with `await using`. The server closes at the end of the test, even when the test fails.

```ts
import { startTestHttpServer } from '@internal/test-http-server';
import { expect, test } from 'vitest';

test('read a word list', async () => {
  await using server = await startTestHttpServer({
    '/words.txt': { headers: { etag: '"words"' }, body: 'one\ntwo\n' }
  });

  const response = await fetch(server.url('/words.txt'));

  expect(response.headers.get('etag')).toBe('"words"');
  expect(await response.text()).toBe('one\ntwo\n');
});
```

The server picks a free port. Use `server.url(path)` to get the full `URL` of a path.

When several tests need the same routes, put the call in a `startServer()` function in the test file, and call it from
each test.

## Routes

The routes are an object. Each key is a path that starts with `/`, and each value is the response for that path:

| Field     | Description                                      | Default |
| --------- | ------------------------------------------------ | ------- |
| `status`  | The HTTP status code.                            | `200`   |
| `headers` | The response headers.                            | none    |
| `body`    | A string or bytes. The server sends it as it is. | no body |

- A path that isn't in the routes gets a 404.
- A query string is part of the path: `/words.txt?v=2` needs its own route.
- The request method makes no difference, except that a response to `HEAD` has no body.

Some common routes:

```ts
import { gzipSync } from 'node:zlib';

const routes = {
  // A compressed file.
  '/words.txt.gz': { body: gzipSync('one\ntwo\n') },
  // A text file that is compressed only while it's sent. A `fetch` call decompresses it.
  '/words.txt': { headers: { 'content-encoding': 'gzip' }, body: gzipSync('one\ntwo\n') },
  '/redirect': { status: 302, headers: { location: '/words.txt' } },
  '/unavailable': { status: 503 }
};
```

## A server that can't be reached

Use `unreachableUrl` to test a failed connection. Nothing listens on its port, so `fetch` fails with `ECONNREFUSED`.

```ts
import { unreachableUrl } from '@internal/test-http-server';
import { expect, test } from 'vitest';

test('the server cannot be reached', async () => {
  await expect(fetch(unreachableUrl)).rejects.toHaveProperty('cause.code', 'ECONNREFUSED');
});
```

## Change the server

Tests import the built files in `dist/`. `pnpm install` builds them the first time. After a change to the source,
build them again:

```sh
pnpm --filter @internal/test-http-server run build
```

If a test can't import the package, the error says what to do:

- "Cannot find package": run `pnpm install`.
- "Failed to resolve entry for package": run the build command above.

<!-- cspell:ignore ECONNREFUSED -->
