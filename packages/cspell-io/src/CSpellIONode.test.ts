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
import { decodeDataUrl } from './node/dataUrl.js';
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
        ${'base64'}    | ${true}   | ${gzipSync('café')}
        ${'hex'}       | ${false}  | ${gzipSync('café')}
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
        content                            | encoding       | data                                          | refEncoding
        ${'h\u00E9'}                       | ${undefined}   | ${';charset=utf-8;filename=a.txt,h%C3%A9'}    | ${'utf-8'}
        ${'h\u00E9'}                       | ${'utf16le'}   | ${';charset=utf-8;filename=a.txt,h%C3%A9'}    | ${'utf-8'}
        ${Buffer.from('h\u00E9')}          | ${'utf8'}      | ${';charset=utf-8;filename=a.txt,h%C3%A9'}    | ${'utf-8'}
        ${Buffer.from('hello', 'utf16le')} | ${'utf16le'}   | ${';charset=utf-8;filename=a.txt,hello'}      | ${'utf-8'}
        ${Buffer.from('hello')}            | ${undefined}   | ${';filename=a.txt;base64,aGVsbG8'}           | ${undefined}
        ${'aGVsbG8='}                      | ${'base64'}    | ${';filename=a.txt;base64,aGVsbG8'}           | ${undefined}
        ${'aGVsbG8'}                       | ${'base64url'} | ${';filename=a.txt;base64,aGVsbG8'}           | ${undefined}
        ${'68656c6c6f'}                    | ${'hex'}       | ${';filename=a.txt;base64,aGVsbG8'}           | ${undefined}
        ${Buffer.from('aGVsbG8=')}         | ${'base64'}    | ${';filename=a.txt;base64,aGVsbG8'}           | ${undefined}
        ${Buffer.from('a\uFFFD')}          | ${'utf8'}      | ${';charset=utf-8;filename=a.txt,a%EF%BF%BD'} | ${'utf-8'}
        ${Buffer.from([0, 0xff, 0x61])}    | ${'utf8'}      | ${';filename=a.txt;base64,AP9h'}              | ${undefined}
        ${Buffer.from([0, 0xff, 0x61])}    | ${'base64'}    | ${';filename=a.txt;base64,AP9h'}              | ${undefined}
        ${Buffer.from([0x61, 0, 0x62])}    | ${'utf16le'}   | ${';filename=a.txt;base64,YQBi'}              | ${undefined}
        ${Buffer.from([0x61, 0, 0, 0xd8])} | ${'utf16le'}   | ${';filename=a.txt;base64,YQAA2A'}            | ${undefined}
        ${Buffer.from([0, 0x61, 0xd8, 0])} | ${'utf16be'}   | ${';filename=a.txt;base64,AGHYAA'}            | ${undefined}
    `('writeFile stores $content in $encoding in a data URL', async ({ content, encoding, data, refEncoding }) => {
        const cspellIo = new CSpellIONode();
        const ref = await cspellIo.writeFile({ url: new URL('data:'), baseFilename: 'a.txt', encoding }, content);
        expect(ref.url.href).toBe('data:text/plain' + data);
        expect(ref.encoding).toBe(refEncoding);
    });

    const gzUtf8 = gzipSync('hello');
    const gzUtf16 = gzipSync(Buffer.from('h\u4E2D', 'utf16le'));

    test.each`
        content                              | encoding     | refEncoding  | expected
        ${'hello'}                           | ${undefined} | ${'utf-8'}   | ${'hello'}
        ${'hello'}                           | ${'utf16le'} | ${'utf-8'}   | ${'hello'}
        ${Buffer.from('\u4E2Dh', 'utf16le')} | ${'utf16le'} | ${'utf-8'}   | ${'\u4E2Dh'}
        ${'aGVsbG8='}                        | ${'base64'}  | ${undefined} | ${'hello'}
        ${gzUtf8.toString('base64')}         | ${'base64'}  | ${undefined} | ${'hello'}
        ${gzUtf8}                            | ${undefined} | ${undefined} | ${'hello'}
        ${gzUtf8}                            | ${'utf8'}    | ${undefined} | ${'hello'}
        ${gzUtf8}                            | ${'base64'}  | ${undefined} | ${'hello'}
        ${gzUtf16}                           | ${'utf16le'} | ${undefined} | ${'h\u4E2D'}
    `('writeFile $content in $encoding to a compressed data URL', async (params) => {
        const { content, encoding, refEncoding, expected } = params;
        const cspellIo = new CSpellIONode();
        const ref = await cspellIo.writeFile({ url: new URL('data:'), baseFilename: 'a.txt.gz', encoding }, content);
        const { data } = decodeDataUrl(ref.url);
        expect(ref.url.href).toMatch(/^data:application\/gzip;filename=a\.txt\.gz;base64,/);
        expect(ref.encoding).toBe(refEncoding);
        expect(isGZipped(data)).toBe(true);
        expect(isGZipped(gunzipSync(data))).toBe(false);
        expect((await cspellIo.readFile(ref)).getText()).toBe(expected);
    });

    test('writeFile to a data URL names compressed content', async () => {
        const cspellIo = new CSpellIONode();
        const ref = await cspellIo.writeFile({ url: new URL('data:'), encoding: 'base64' }, gzUtf8.toString('base64'));
        expect(ref.baseFilename).toBe('file.txt.gz');
    });

    test('writeFile to a data URL rejects text in an encoding that is not supported', async () => {
        const cspellIo = new CSpellIONode();
        const ref = { url: new URL('data:'), encoding: 'latin1' as 'utf8' };
        await expect(cspellIo.writeFile(ref, Buffer.from('hello'))).rejects.toThrow('Unsupported encoding: latin1');
    });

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

    test('readFile a file that was compressed twice', async () => {
        const url = toFileURL(pathToTemp('twice.txt.gz'));
        await fs.mkdir(new URL('.', url), { recursive: true });
        await fs.writeFile(url, gzipSync(gzipSync('hello')));
        expect((await new CSpellIONode().readFile(url)).getText()).toBe('hello');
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

    test.each`
        content                            | encoding       | stored
        ${'h\u00E9'}                       | ${undefined}   | ${'68c3a9'}
        ${'h\u00E9'}                       | ${'utf8'}      | ${'68c3a9'}
        ${'h\u00E9'}                       | ${'utf16le'}   | ${'fffe6800e900'}
        ${'h\u00E9'}                       | ${'utf16be'}   | ${'feff006800e9'}
        ${'aGVsbG8='}                      | ${'base64'}    | ${'614756736247383d'}
        ${'aGVsbG8'}                       | ${'base64url'} | ${'61475673624738'}
        ${'68656c6c6f'}                    | ${'hex'}       | ${'36383635366336633666'}
        ${Buffer.from('aGVsbG8=')}         | ${'base64'}    | ${'614756736247383d'}
        ${Buffer.from('hello', 'utf16le')} | ${'utf16le'}   | ${'680065006c006c006f00'}
    `('writeFile stores $content in $encoding', async ({ content, encoding, stored }) => {
        const cspellIo = new CSpellIONode();
        const url = toFileURL(pathToTemp('stored.txt'));
        const urlGz = toFileURL(pathToTemp('stored.txt.gz'));
        await fs.mkdir(new URL('.', url), { recursive: true });

        const ref = await cspellIo.writeFile({ url, encoding }, content);
        const refGz = await cspellIo.writeFile({ url: urlGz, encoding }, content);

        expect((await fs.readFile(url)).toString('hex')).toBe(stored);
        expect(gunzipSync(await fs.readFile(urlGz)).toString('hex')).toBe(stored);
        expect(ref.encoding).toBe(encoding);
        expect(refGz.encoding).toBe(encoding);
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

// cspell:ignore YQAA AGHYAA
