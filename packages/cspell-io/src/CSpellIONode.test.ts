/* eslint-disable unicorn/text-encoding-identifier-case */
import { promises as fs } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

import { createResponse, ServiceBus } from '@cspell/cspell-service-bus';
import type { TestHttpServer } from '@internal/test-http-server';
import { startTestHttpServer, unreachableUrl } from '@internal/test-http-server';
import { describe, expect, test } from 'vitest';

import { isGZipped } from './common/encode-decode.js';
import { createTextFileResource, decodeFileResource, renameFileResource } from './common/index.js';
import { CSpellIONode } from './CSpellIONode.js';
import { toFileURL } from './node/file/url.js';
import { RequestFsReadFile } from './requests/index.js';
import { makePathToFile, pathToSample as ps, pathToTemp } from './test/test.helper.js';

const sc = (m: string) => expect.stringContaining(m);
const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe('CSpellIONode', () => {
    test('constructor', () => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo).toBeDefined();
    });

    test.each`
        filename                                                                     | baseFilename            | content
        ${__filename}                                                                | ${basename(__filename)} | ${sc('This bit of text')}
        ${ps('cities.txt')}                                                          | ${'cities.txt'}         | ${sc('San Francisco\n')}
        ${ps('cities.txt.gz')}                                                       | ${'cities.txt.gz'}      | ${sc('San Francisco\n')}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}       | ${'hello.txt'}          | ${sc('Hello, World!')}
        ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'} | ${undefined}            | ${sc('Hello, World!')}
    `('readFile $filename', async ({ filename, content, baseFilename }) => {
        const cspellIo = new CSpellIONode();
        const url = toFileURL(filename);
        const expected = { url, content, baseFilename };
        const result = await cspellIo.readFile(filename);
        expect(result.url).toEqual(expected.url);
        expect(result.getText()).toEqual(expected.content);
        expect(result.baseFilename).toEqual(expected.baseFilename);
    });

    test.each`
        options
        ${undefined}
        ${'utf8'}
        ${{ encoding: 'utf8' }}
    `('readFile compressed $options', async ({ options }) => {
        const result = await new CSpellIONode().readFile(ps('cities.txt.gz'), options);
        expect(isGZipped(result.content)).toBe(false);
    });

    test.each`
        encoding       | inOptions | content
        ${'base64'}    | ${true}   | ${Buffer.from('café')}
        ${'base64'}    | ${false}  | ${Buffer.from('café')}
        ${'base64url'} | ${true}   | ${Buffer.from('café')}
        ${'hex'}       | ${false}  | ${Buffer.from('café')}
        ${'base64'}    | ${true}   | ${Buffer.from('\uFEFFcafé', 'utf16le')}
    `('readFile decodes a file in $encoding, in options: $inOptions', async ({ encoding, inOptions, content }) => {
        const io = new CSpellIONode();
        const url = toFileURL(pathToTemp(`encoded.${encoding}.txt`));
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, content.toString(encoding));
        const result = await (inOptions ? io.readFile(url, encoding) : io.readFile({ url, encoding }));
        expect(result.content).toBeInstanceOf(Uint8Array);
        expect(result.encoding).toBeUndefined();
        expect(result.getText()).toBe('café');
    });

    test.each`
        encoding                | expected
        ${'base64'}             | ${gzipSync('café')}
        ${'gzip, base64'}       | ${Buffer.from('café')}
        ${'utf8, gzip, base64'} | ${'café'}
    `('readFile decodes compressed content in base64, encoding: $encoding', async ({ encoding, expected }) => {
        const url = toFileURL(pathToTemp('compressed.base64.txt'));
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, gzipSync('café').toString('base64'));
        const { content } = await new CSpellIONode().readFile(url, encoding);
        expect(typeof content).toBe(typeof expected);
        expect([...content]).toEqual([...expected]);
    });

    test('readFile without decoding', async () => {
        const io = new CSpellIONode();
        const url = toFileURL(pathToTemp('not-decoded.txt.gz'));
        const stored = gzipSync('café');
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, stored);
        const file = await io.readFile(url, { encoding: 'utf8', decode: false });
        expect([...file.content]).toEqual([...stored]);
        expect(file.encoding).toBe('utf8');
        const decoded = await file.decode();
        expect(decoded.content).toBe('café');
        expect(decoded.content).toBe((await io.readFile(url, 'utf8')).content);
    });

    test.each`
        encoding
        ${'base64'}
        ${'hex'}
    `('readFile decodes a file in $encoding with line breaks', async ({ encoding }) => {
        const io = new CSpellIONode();
        const url = toFileURL(pathToTemp('wrapped.txt'));
        const text = 'A text that is longer than one line. '.repeat(5);
        const lines = Buffer.from(text)
            .toString(encoding)
            .match(/.{1,60}/g);
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, lines?.join('\r\n') + '\n');
        expect((await io.readFile(url, encoding)).getText()).toBe(text);
    });

    test.each`
        handler                  | decode
        ${'labels the content'}  | ${false}
        ${'decodes the content'} | ${true}
    `('readFile from a registered handler that $handler', async ({ decode }) => {
        const bus = new ServiceBus();
        const io = new CSpellIONode(bus);
        const content = Buffer.from('hello').toString('base64');
        bus.addHandler(
            RequestFsReadFile.createRequestHandler(({ params }) => {
                const { url, encoding } = params;
                const file = createTextFileResource({ url, content, encoding });
                return createResponse(decode ? decodeFileResource(file) : Promise.resolve(file));
            }),
        );
        const url = new URL('file:///words.txt');
        expect((await io.readFile(url, 'base64')).getText()).toBe('hello');
        expect((await io.readFile({ url, encoding: 'base64' })).getText()).toBe('hello');
    });

    test('readFile a compressed file in base64', async () => {
        const io = new CSpellIONode();
        const url = toFileURL(pathToTemp('compressed.txt'));
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, gzipSync('aGVsbG8='));
        const result = await io.readFile(url, 'base64');
        expect(result.getText()).toBe('hello');
    });

    test.each`
        baseFilename
        ${'cities.txt'}
        ${'cities.txt.gz'}
    `('readFile http $baseFilename', async ({ baseFilename }) => {
        await using server = await startServer();
        const cspellIo = new CSpellIONode();
        const url = server.url(baseFilename);
        const result = await cspellIo.readFile(url.href);
        expect(result.url).toEqual(url);
        expect(result.getText()).toEqual(sc('San Francisco\n'));
        expect(result.baseFilename).toEqual(baseFilename);
    });

    test.each`
        baseFilename      | content
        ${'hello.txt'}    | ${'This bit of text'}
        ${'cities.md'}    | ${'San Francisco\n'}
        ${'words.txt.gz'} | ${'one\ntwo\nthree\n'}
    `('dataURL write/readFile $baseFilename', async ({ content, baseFilename }) => {
        const cspellIo = new CSpellIONode();
        const url = toFileURL(`data:text/plain,placeholder`);
        const ref = await cspellIo.writeFile({ url, baseFilename }, content);
        const result = await cspellIo.readFile(ref);
        // console.error('dataURL %o', { ref, result });
        expect(result.getText()).toEqual(content);
        expect(result.baseFilename).toEqual(baseFilename);
    });

    test.each`
        url                                           | expected
        ${'data:text/plain;filename=hello.txt,'}      | ${'hello.txt'}
        ${'data:text/plain;filename=my%20file.txt,'}  | ${'my file.txt'}
        ${'data:application/gzip;filename=a.txt.gz,'} | ${'a.txt.gz'}
        ${'data:text/plain;filename=50%.txt,'}        | ${'file.txt'}
        ${'data:text/plain,'}                         | ${'file.txt'}
    `('writeFile to $url uses its filename', async ({ url, expected }) => {
        const cspellIo = new CSpellIONode();
        const ref = await cspellIo.writeFile(new URL(url), 'hello');
        const result = await cspellIo.readFile(ref);
        expect(ref.baseFilename).toBe(expected);
        expect(result.baseFilename).toBe(expected);
        expect(result.getText()).toBe('hello');
    });

    test.each`
        baseFilename  | content                            | encoding        | expectedEncoding  | expected
        ${'a.txt'}    | ${Buffer.from('hello', 'utf16le')} | ${'utf16le'}    | ${'utf16le'}      | ${'hello'}
        ${'a.txt'}    | ${Buffer.from('hello', 'utf16le')} | ${undefined}    | ${undefined}      | ${'hello'}
        ${'a.txt'}    | ${Buffer.from('aGVsbG8=')}         | ${'base64'}     | ${'base64'}       | ${'hello'}
        ${'a.txt'}    | ${'aGVsbG8='}                      | ${'base64'}     | ${'base64, utf8'} | ${'hello'}
        ${'a.txt'}    | ${'hello'}                         | ${'utf16le'}    | ${'utf16le'}      | ${'hello'}
        ${'a.md'}     | ${'h\u00E9llo'}                    | ${undefined}    | ${'utf8'}         | ${'h\u00E9llo'}
        ${'a.txt.gz'} | ${'hello'}                         | ${'utf16le'}    | ${'utf16le'}      | ${'hello'}
        ${'a.txt.gz'} | ${gzipSync('hello')}               | ${'utf8, gzip'} | ${'utf8, gzip'}   | ${'hello'}
    `(
        'writeFile to a data URL returns the encoding, $baseFilename $encoding $content',
        async ({ baseFilename, content, encoding, expectedEncoding, expected }) => {
            const cspellIo = new CSpellIONode();
            const url = new URL('data:text/plain,');
            const ref = await cspellIo.writeFile({ url, baseFilename, encoding }, content);
            expect(ref.encoding).toBe(expectedEncoding);
            const result = await cspellIo.readFile(ref);
            expect(result.getText()).toBe(expected);
        },
    );

    test.each`
        content                 | encoding     | expected
        ${'hello'}              | ${undefined} | ${'data:text/plain;charset=utf-8;filename=a.txt,hello'}
        ${'hello'}              | ${'utf-8'}   | ${'data:text/plain;charset=utf-8;filename=a.txt,hello'}
        ${'aGVsbG8'}            | ${'base64'}  | ${'data:text/plain;charset=utf-8;filename=a.txt,aGVsbG8'}
        ${'hi'}                 | ${'utf16le'} | ${'data:text/plain;filename=a.txt;base64,__5oAGkA'}
        ${Buffer.from('hello')} | ${'utf8'}    | ${'data:text/plain;filename=a.txt;base64,aGVsbG8'}
    `('writeFile $content in $encoding to a data URL', async ({ content, encoding, expected }) => {
        const url = new URL('data:text/plain,');
        const ref = await new CSpellIONode().writeFile({ url, baseFilename: 'a.txt', encoding }, content);
        expect(ref.url.href).toBe(expected);
    });

    test.each`
        filename            | content                    | encoding     | stored                                   | expectedEncoding
        ${'written.txt'}    | ${'hello'}                 | ${undefined} | ${Buffer.from('hello')}                  | ${'utf8'}
        ${'written.txt'}    | ${'hello'}                 | ${'utf16le'} | ${Buffer.from('\uFEFFhello', 'utf16le')} | ${'utf16le'}
        ${'written.txt'}    | ${'aGVsbG8='}              | ${'base64'}  | ${Buffer.from('aGVsbG8=')}               | ${'base64, utf8'}
        ${'written.txt'}    | ${Buffer.from('aGVsbG8=')} | ${'base64'}  | ${Buffer.from('aGVsbG8=')}               | ${'base64'}
        ${'written.txt.gz'} | ${'aGVsbG8='}              | ${'base64'}  | ${Buffer.from('aGVsbG8=')}               | ${'base64, utf8'}
    `(
        'writeFile $filename $content in $encoding',
        async ({ filename, content, encoding, stored, expectedEncoding }) => {
            const io = new CSpellIONode();
            const url = toFileURL(pathToTemp(filename));
            await fs.mkdir(new URL('.', url), { recursive: true });
            const ref = await io.writeFile({ url, encoding }, content);
            expect(ref.encoding).toBe(expectedEncoding);
            const bytes = await fs.readFile(url);
            expect(isGZipped(bytes)).toBe(filename.endsWith('.gz'));
            expect(isGZipped(bytes) ? gunzipSync(bytes) : bytes).toEqual(stored);
            expect((await io.readFile(ref)).getText()).toBe('hello');
        },
    );

    test.each`
        filename                         | expected
        ${ps('cities.not_found.txt')}    | ${oc({ code: 'ENOENT' })}
        ${ps('cities.not_found.txt.gz')} | ${oc({ code: 'ENOENT' })}
    `('readFile not found $filename', async ({ filename, expected }) => {
        const cspellIo = new CSpellIONode();
        await expect(cspellIo.readFile(filename)).rejects.toEqual(expected);
    });

    test('readFile of a file URL that is not a valid local path rejects', async () => {
        const cspellIo = new CSpellIONode();
        const url = new URL('file:///a%2Fb.txt');
        await expect(cspellIo.readFile(url)).rejects.toEqual(oc({ code: 'ERR_INVALID_FILE_URL_PATH' }));
    });

    test.each`
        path
        ${'/not_found/cities.txt'}
        ${'/not_found/cities.txt.gz'}
    `('readFile not found http $path', async ({ path }) => {
        await using server = await startServer();
        const cspellIo = new CSpellIONode();
        await expect(cspellIo.readFile(server.url(path).href)).rejects.toEqual(oc({ code: 'ENOENT' }));
    });

    test('readFile decompresses a file once', async () => {
        const url = toFileURL(pathToTemp('twice.txt.gz'));
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, gzipSync(gzipSync('hello')));
        const file = await new CSpellIONode().readFile(url);
        expect([...file.content]).toEqual([...gzipSync('hello')]);
        expect((await file.decode()).getText()).toBe('hello');
    });

    const stats = {
        urlA: { eTag: 'W/"10c5e3c7c73159515d4334813d6ba0255230270d92ebfdbd37151db7a0db5918"', mtimeMs: 0, size: -1 },
        urlB: { eTag: 'W/"10c5e3c7c73159515d4334813d6ba0255230270d92ebfdbd37151db7a0dbffff"', mtimeMs: 0, size: -1 },
        file1: { mtimeMs: 1_658_757_408_444.0342, size: 1886 },
        file2: { mtimeMs: 1_658_757_408_444.0342, size: 2886 },
        file3: { mtimeMs: 1_758_757_408_444.0342, size: 1886 },
    };

    test.each`
        left           | right          | expected
        ${stats.urlA}  | ${stats.urlA}  | ${0}
        ${stats.urlA}  | ${stats.file1} | ${1}
        ${stats.file1} | ${stats.file3} | ${-1}
        ${stats.file2} | ${stats.file3} | ${1}
    `('getStat $left <> $right', async ({ left, right, expected }) => {
        const cspellIo = new CSpellIONode();
        const r = cspellIo.compareStats(left, right);
        expect(r).toEqual(expected);
    });

    test('getStat file', async () => {
        const cspellIo = new CSpellIONode();
        const r = await cspellIo.getStat(__filename);
        expect(r).toEqual(oc({ mtimeMs: expect.any(Number) }));
    });

    test('getStat http', async () => {
        await using server = await startServer();
        const cspellIo = new CSpellIONode();
        const r = await cspellIo.getStat(server.url('/cities.txt').href);
        expect(r).toEqual(oc({ eTag: 'W/"cities"' }));
    });

    test('getStat file not found', async () => {
        const cspellIo = new CSpellIONode();
        const r = cspellIo.getStat(ps(__dirname, 'not-found.nf'));
        await expect(r).rejects.toEqual(oc({ code: 'ENOENT' }));
    });

    test('getStat of a server that cannot be reached', async () => {
        const cspellIo = new CSpellIONode();
        await expect(cspellIo.getStat(unreachableUrl.href)).rejects.toEqual(oc({ code: 'ECONNREFUSED' }));
    });

    test.each`
        url           | expected
        ${__filename} | ${oc({ mtimeMs: expect.any(Number) })}
    `('getStatSync $url', ({ url, expected }) => {
        const cspellIo = new CSpellIONode();
        const r = cspellIo.getStatSync(url);
        expect(r).toEqual(expected);
    });

    test.each`
        url                                                                                      | expected
        ${'https://raw.githubusercontent.com/streetsidesoftware/cspell/main/tsconfig.base.json'} | ${'The URL must be of scheme file'}
        ${ps(__dirname, 'not-found.nf')}                                                         | ${oc({ code: 'ENOENT' })}
    `('getStatSync with error $url', async ({ url, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(() => cspellIo.getStatSync(url)).toThrow(expected);
    });

    test.each`
        filename
        ${pathToTemp('cities.txt')}
        ${pathToTemp('cities.txt.gz')}
    `('writeFile $filename', async ({ filename }) => {
        const content = await fs.readFile(ps('cities.txt'), 'utf8');
        const cspellIo = new CSpellIONode();
        await makePathToFile(filename);
        await cspellIo.writeFile(filename, content);
        const result = await cspellIo.readFile(filename);
        expect(result.getText()).toEqual(content);
    });

    test('writeFile a compressed file under a new name', async () => {
        const cspellIo = new CSpellIONode();
        const file = await cspellIo.readFile(ps('cities.txt.gz'));
        const filename = pathToTemp('renamed-cities.txt');
        await makePathToFile(filename);
        const ref = renameFileResource(file, toFileURL(filename));
        await cspellIo.writeFile(ref, file.content);
        expect(isGZipped(await fs.readFile(filename))).toBe(false);
    });

    test.each`
        filename      | content                    | encoding
        ${'a.txt'}    | ${'aGVsbG8='}              | ${'base64'}
        ${'a.txt.gz'} | ${'aGVsbG8='}              | ${'base64'}
        ${'a.txt'}    | ${Buffer.from('aGVsbG8=')} | ${'base64'}
        ${'a.txt'}    | ${'hello'}                 | ${'utf16le'}
        ${'a.txt.gz'} | ${'hello'}                 | ${'utf16le'}
    `('read with the reference from writeFile: $filename $content $encoding', async (params) => {
        const { filename, content, encoding } = params;
        const cspellIo = new CSpellIONode();
        const file = pathToTemp(filename);
        await makePathToFile(file);
        const ref = await cspellIo.writeFile({ url: toFileURL(file), encoding }, content);
        expect((await cspellIo.readFile(ref)).getText()).toBe('hello');
    });

    test.each`
        filename                                                                          | expected
        ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'} | ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}            | ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}
        ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}      | ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}
    `('toUrl $filename', ({ filename, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo.toURL(filename).toString()).toEqual(expected);
    });

    test.each`
        filename                                                                          | relativeTo               | expected
        ${'samples/cities.txt'}                                                           | ${'file:///usr/local/'}  | ${'file:///usr/local/samples/cities.txt'}
        ${'samples/cities.txt'}                                                           | ${'https://example.com'} | ${'https://example.com/samples/cities.txt'}
        ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'} | ${'file:///usr/local/'}  | ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}            | ${'file:///usr/local/'}  | ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}
    `('toUrl relativeTo $filename $relativeTo', ({ filename, relativeTo, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo.toURL(filename, relativeTo).toString()).toEqual(expected);
    });

    test.each`
        filename                                                                          | expected
        ${ps('samples/cities.txt')}                                                       | ${sc('samples/cities.txt')}
        ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'} | ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}            | ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}
        ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}      | ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}
    `('toFileUrl $filename', ({ filename, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo.toFileURL(filename).toString()).toEqual(expected);
    });

    test.each`
        filename                                                                          | relativeTo              | expected
        ${ps('samples/cities.txt')}                                                       | ${'file:///usr/local/'} | ${sc('samples/cities.txt')}
        ${'samples/cities.txt'}                                                           | ${'file:///usr/local/'} | ${'file:///usr/local/samples/cities.txt'}
        ${'samples/cities.txt'}                                                           | ${ps()}                 | ${pathToFileURL(ps('samples/cities.txt')).toString()}
        ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'} | ${'file:///usr/local/'} | ${'https://raw.guc.com/sss/cspell/main/packages/cspell-io/samples/cities.txt.gz'}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}            | ${'file:///usr/local/'} | ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}
    `('toFileUrl relativeTo $filename $relativeTo', ({ filename, relativeTo, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo.toFileURL(filename, relativeTo).toString()).toEqual(expected);
    });

    test.each`
        filename                                                                                                       | expected
        ${ps('samples/cities.txt')}                                                                                    | ${'cities.txt'}
        ${'https://raw.githubusercontent.com/streetsidesoftware/cspell/main/packages/cspell-io/samples/cities.txt.gz'} | ${'cities.txt.gz'}
        ${'https://example.com/examples/code/'}                                                                        | ${'code/'}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}                                         | ${'hello.txt'}
        ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}                                   | ${'text.plain'}
    `('uriBasename $filename', ({ filename, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo.urlBasename(toFileURL(filename))).toEqual(expected);
    });

    test.each`
        filename                                                                                                       | expected
        ${ps('samples/cities.txt')}                                                                                    | ${sc('samples/')}
        ${'https://raw.githubusercontent.com/streetsidesoftware/cspell/main/packages/cspell-io/samples/cities.txt.gz'} | ${'https://raw.githubusercontent.com/streetsidesoftware/cspell/main/packages/cspell-io/samples/'}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}                                         | ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}
        ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}                                   | ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'}
    `('uriDirname $filename', ({ filename, expected }) => {
        const cspellIo = new CSpellIONode();
        expect(cspellIo.urlDirname(toFileURL(filename)).toString()).toEqual(expected);
    });
});

async function startServer(): Promise<TestHttpServer> {
    return startTestHttpServer({
        '/cities.txt': { headers: { etag: 'W/"cities"' }, body: await fs.readFile(ps('cities.txt')) },
        '/cities.txt.gz': { body: await fs.readFile(ps('cities.txt.gz')) },
    });
}
