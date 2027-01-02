import assert from 'node:assert';
import { promises as fsp } from 'node:fs';
import { basename } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

import { unreachableUrl } from '@internal/test-http-server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { isGZipped } from '../common/encode-decode.js';
import { CFileResource, createTextFileResource } from '../common/index.js';
import { toFileURL, urlBasename } from '../lib/url/url.js';
import type { CSpellIO } from '../models/CSpellIO.js';
import { FileType } from '../models/Stats.js';
import { getDefaultCSpellIO } from '../platform/node/CSpellIONode.js';
import { pathToSample as ps, pathToTemp } from '../test/test.helper.js';
import { VFSErrorUnsupportedRequest } from '../vfs/errors.js';
import { FSCapabilityFlags } from '../vfs/VFileSystem.js';
import type { VFileSystemProvider, VirtualFS, VProviderFileSystem } from '../vfs/VirtualFS.js';
import { createVirtualFS, getDefaultVFileSystem } from './CVirtualFS.js';

const sc = (m: string) => expect.stringContaining(m);
const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

let mockConsoleLog = vi.spyOn(console, 'log');

describe('VirtualFs', () => {
    let virtualFs: VirtualFS;

    beforeEach(() => {
        virtualFs = createVirtualFS();
        mockConsoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        virtualFs.dispose();
        vi.resetAllMocks();
    });

    test('should create a file system', () => {
        const defaultFs = virtualFs.getFS(new URL('file:///'));
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        const mockGetFileSystem = vi.mocked(provider.getFileSystem);
        mockGetFileSystem.mockImplementation((url) => (url.protocol === 'file:' ? mfs : undefined));
        const d = virtualFs.registerFileSystemProvider(provider);
        const fs = virtualFs.getFS(new URL('file:///'));
        expect(fs.hasProvider).toBe(true);
        expect(fs.providerInfo.name).toBe('mockFileSystemProvider');

        expect(mockGetFileSystem).toHaveBeenCalledTimes(1);

        // ask again
        const fs2 = virtualFs.getFS(new URL('file:///'));
        expect(fs2.hasProvider).toBe(true);
        expect(fs2.providerInfo).toBe(mfs.providerInfo);

        expect(mockGetFileSystem).toHaveBeenCalledTimes(1);

        d.dispose();

        // ask again
        const fs3 = virtualFs.getFS(new URL('file:///'));
        expect(fs3).toBeDefined();
        expect(fs3.hasProvider).toBe(true);
        expect(fs3.providerInfo).toBe(defaultFs.providerInfo);
    });

    test('should dispose of everything', () => {
        const virtualFs = createVirtualFS();
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        const mockGetFileSystem = vi.mocked(provider.getFileSystem);
        mockGetFileSystem.mockImplementation((url) => (url.protocol === 'file:' ? mfs : undefined));
        virtualFs.registerFileSystemProvider(provider);
        const fs = virtualFs.getFS(new URL('file:///'));
        expect(fs.hasProvider).toBe(true);
        expect(fs.providerInfo.name).toBe('mockFileSystemProvider');

        expect(mockGetFileSystem).toHaveBeenCalledTimes(1);

        virtualFs.dispose();

        expect(vi.mocked(provider.dispose)).toHaveBeenCalledTimes(1);
    });

    test('should have a file: default.', () => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((url) => (url.protocol === 'untitled:' ? mfs : undefined));
        const d = virtualFs.registerFileSystemProvider(provider);
        const fs = virtualFs.getFS(new URL('file:///'));
        expect(fs.hasProvider).toBe(true);
        expect(fs).not.toBe(mfs);
        d.dispose();
    });

    test('should not find a FS', async () => {
        const provider = mockFileSystemProvider();
        vi.mocked(provider.getFileSystem).mockImplementation((url, next) => next(url));
        virtualFs.registerFileSystemProvider(provider);
        const url = new URL('ftp://example.com/data.json');
        const fs = virtualFs.getFS(url);
        expect(fs.hasProvider).toBe(false);

        await expect(fs.readFile(url)).rejects.toThrowError('Unsupported request: readFile');
    });

    test('should have a file: default when calling next', () => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((url, next) => next(url));
        virtualFs.registerFileSystemProvider(provider);
        const fs = virtualFs.getFS(new URL('file:///'));
        expect(fs.hasProvider).toBe(true);
        expect(fs).not.toBe(mfs);
    });

    test('try reading a file.', async () => {
        const fs = virtualFs.fs;
        expect(fs).toBeDefined();

        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((_url) => mfs);
        virtualFs.registerFileSystemProvider(provider);

        vi.mocked(mfs.readFile).mockImplementation((url) => Promise.resolve(CFileResource.from(url, 'Hello World')));

        const result = fs.readFile(new URL('file:///hello.txt'));
        await expect(result).resolves.toEqual(oc({ content: 'Hello World' }));
    });

    test('try readDirectory.', async () => {
        const fs = virtualFs.fs;
        const result = fs.readDirectory(new URL('.', import.meta.url));
        await expect(result).resolves.toEqual(
            expect.arrayContaining([
                oc({
                    fileType: 1,
                    url: new URL(import.meta.url),
                    name: urlBasename(import.meta.url),
                    dir: new URL('.', import.meta.url),
                }),
            ]),
        );
    });

    test('try readDirectory failure', async () => {
        const fs = virtualFs.fs;
        // Cannot read directory of a file.
        const result = fs.readDirectory(new URL(import.meta.url));
        await expect(result).rejects.toThrowError();
    });

    test('try unsupported readFile', async () => {
        const fs = virtualFs.fs;
        const result = fs.readFile(new URL('ftp://example.com/data.json'));
        await expect(result).rejects.toThrowError('Unsupported request: readFile');
        await expect(result).rejects.toBeInstanceOf(VFSErrorUnsupportedRequest);
    });

    test('try unsupported stat', async () => {
        const fs = virtualFs.fs;
        const result = fs.stat(new URL('ftp://example.com/data.json'));
        await expect(result).rejects.toThrowError('Unsupported request: stat');
        await expect(result).rejects.toBeInstanceOf(VFSErrorUnsupportedRequest);
    });

    test('try unsupported readDirectory', async () => {
        const fs = virtualFs.fs;
        const result = fs.readDirectory(new URL('ftp://example.com/data.json'));
        await expect(result).rejects.toThrowError('Unsupported request: readDirectory');
        await expect(result).rejects.toBeInstanceOf(VFSErrorUnsupportedRequest);
    });

    test.each`
        filename               | baseFilename            | content
        ${__filename}          | ${basename(__filename)} | ${sc('This bit of text')}
        ${ps('cities.txt')}    | ${'cities.txt'}         | ${sc('San Francisco\n')}
        ${ps('link.txt')}      | ${'link.txt'}           | ${sc('San Francisco\n')}
        ${ps('cities.txt.gz')} | ${'cities.txt.gz'}      | ${sc('San Francisco\n')}
    `('readFile $filename', async ({ filename, content, baseFilename }) => {
        const url = toFileURL(filename);
        const fs = getDefaultVFileSystem();
        const expected = { url, content, baseFilename };
        const result = await fs.readFile(url);
        assert(result instanceof CFileResource);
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
        const url = toFileURL(ps('cities.txt.gz'));
        const result = await getDefaultVFileSystem().readFile(url, options);
        expect(result.url).toEqual(url);
        expect(isGZipped(result.content)).toBe(false);
        const text = gunzipSync(await fsp.readFile(url)).toString('utf8');
        expect(new TextDecoder().decode(await result.getBytes())).toBe(text);
    });

    test.each`
        encoding       | inOptions | content
        ${'base64'}    | ${true}   | ${Buffer.from('café')}
        ${'base64'}    | ${false}  | ${Buffer.from('café')}
        ${'base64url'} | ${true}   | ${Buffer.from('café')}
        ${'hex'}       | ${false}  | ${Buffer.from('café')}
        ${'base64'}    | ${true}   | ${Buffer.from('\uFEFFcafé', 'utf16le')}
    `('readFile decodes a file in $encoding, in options: $inOptions', async ({ encoding, inOptions, content }) => {
        const io = getDefaultVFileSystem();
        const url = toFileURL(pathToTemp(`encoded.${encoding}.txt`));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, content.toString(encoding));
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
        const io = getDefaultVFileSystem();
        const url = toFileURL(pathToTemp('wrapped.txt'));
        const text = 'A text that is longer than one line. '.repeat(5);
        const lines = Buffer.from(text)
            .toString(encoding)
            .match(/.{1,60}/g);
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, lines?.join('\r\n') + '\n');
        expect((await io.readFile(url, encoding)).getText()).toBe(text);
    });

    test('readFile a compressed file in base64', async () => {
        const io = getDefaultVFileSystem();
        const url = toFileURL(pathToTemp('compressed.txt'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, gzipSync('aGVsbG8='));
        const result = await io.readFile(url, 'base64');
        expect(result.getText()).toBe('hello');
    });

    test.each`
        written      | useReference | encoding     | expected
        ${'base64'}  | ${true}      | ${undefined} | ${'hello'}
        ${'base64'}  | ${true}      | ${'utf8'}    | ${'hello'}
        ${'base64'}  | ${false}     | ${undefined} | ${'aGVsbG8='}
        ${'base64'}  | ${false}     | ${'base64'}  | ${'hello'}
        ${undefined} | ${false}     | ${'base64'}  | ${'hello'}
    `(
        'readFile a virtual file, written as $written, by reference: $useReference, encoding: $encoding',
        async ({ written, useReference, encoding, expected }) => {
            const url = new URL('cspell-vfs:///base64.txt');
            const ref = await virtualFs.fs.writeFile({ url, content: 'aGVsbG8=', encoding: written });
            const result = await virtualFs.fs.readFile(useReference ? ref : url, { encoding });
            expect(result.getText()).toBe(expected);
        },
    );

    test('readFile decompresses a file once', async () => {
        const url = toFileURL(pathToTemp('twice.txt.gz'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        const compressed = gzipSync('hello');
        await fsp.writeFile(url, gzipSync(compressed));
        const file = await getDefaultVFileSystem().readFile(url);
        expect(Buffer.from(file.content)).toEqual(compressed);
    });

    test.each`
        content
        ${'YUdrPQ=='}
        ${Buffer.from('YUdrPQ==')}
    `('readFile decodes the encoding of the provider, and then the given one: $content', async ({ content }) => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockReturnValue(mfs);
        virtualFs.registerFileSystemProvider(provider);
        const url = new URL('mock:///words.txt');
        vi.mocked(mfs.readFile).mockResolvedValue({ url, content, encoding: 'base64' });
        expect((await virtualFs.fs.readFile(url, 'base64')).getText()).toBe('hi');
    });

    describe('readFile from a registered provider', () => {
        const url = new URL('mock:///words.txt');
        const fileUrl = toFileURL(pathToTemp('provider/words.txt'));

        type ReadFile = VProviderFileSystem['readFile'];

        const returnsStoredContent: ReadFile = async () => ({
            url,
            content: new Uint8Array(await fsp.readFile(fileUrl)),
        });
        const usesCSpellIO: ReadFile = (_url, options) => getDefaultCSpellIO().readFile(fileUrl, options);
        const usesCSpellIOWithReference: ReadFile = (ref, options) =>
            getDefaultCSpellIO().readFile(ref instanceof URL ? fileUrl : { ...ref, url: fileUrl }, options);

        function registerProvider(readFile: ReadFile): VProviderFileSystem {
            const provider = mockFileSystemProvider();
            const mfs = mockFileSystem();
            vi.mocked(provider.getFileSystem).mockReturnValue(mfs);
            vi.mocked(mfs.readFile).mockImplementation(readFile);
            virtualFs.registerFileSystemProvider(provider);
            return mfs;
        }

        const base64 = Buffer.from(Buffer.from('一月').toString('base64'));
        const utf16 = Buffer.from('一月', 'utf16le');

        test.each`
            provider                      | readFile                     | encoding     | stored
            ${'returns stored content'}   | ${returnsStoredContent}      | ${'base64'}  | ${base64}
            ${'returns stored content'}   | ${returnsStoredContent}      | ${'utf16le'} | ${utf16}
            ${'uses CSpellIO'}            | ${usesCSpellIO}              | ${'base64'}  | ${base64}
            ${'uses CSpellIO'}            | ${usesCSpellIO}              | ${'utf16le'} | ${utf16}
            ${'uses CSpellIO, reference'} | ${usesCSpellIOWithReference} | ${'base64'}  | ${base64}
            ${'uses CSpellIO, reference'} | ${usesCSpellIOWithReference} | ${'utf16le'} | ${utf16}
        `('decodes $encoding, provider: $provider', async ({ readFile, encoding, stored }) => {
            await fsp.mkdir(new URL('.', fileUrl), { recursive: true });
            await fsp.writeFile(fileUrl, stored);
            registerProvider(readFile);
            expect((await virtualFs.fs.readFile(url, encoding)).getText()).toBe('一月');
            expect((await virtualFs.fs.readFile({ url, encoding })).getText()).toBe('一月');
        });

        test('uses the encoding the provider gives', async () => {
            registerProvider(async () => ({ url, content: new Uint8Array(utf16), encoding: 'utf16le' }));
            expect((await virtualFs.fs.readFile(url)).getText()).toBe('一月');
            expect((await virtualFs.fs.readFile(url, 'utf8')).getText()).toBe('一月');
        });

        test.each`
            urlRef                                                                       | expected
            ${url}                                                                       | ${{ url }}
            ${{ url, baseFilename: 'name.txt' }}                                         | ${{ url, baseFilename: 'name.txt' }}
            ${{ url, baseFilename: 'name.txt', encoding: 'hex', encodingChain: 'utf8' }} | ${{ url, baseFilename: 'name.txt' }}
        `('gives the provider a reference without encodings: $urlRef', async ({ urlRef, expected }) => {
            const mfs = registerProvider(async () => ({ url, content: '6869' }));
            const { signal } = new AbortController();
            await virtualFs.fs.readFile(urlRef, { signal });
            expect(mfs.readFile).toHaveBeenLastCalledWith(expected, { signal });
        });
    });

    test('readFile decompresses the content from any provider', async () => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockReturnValue(mfs);
        virtualFs.registerFileSystemProvider(provider);
        const url = new URL('mock:///words.txt.gz');
        vi.mocked(mfs.readFile).mockResolvedValue({ url, content: new Uint8Array(gzipSync('one\n')) });
        const result = await virtualFs.fs.readFile(url);
        expect(isGZipped(result.content)).toBe(false);
        expect(result.getText()).toBe('one\n');
    });

    test('readFile a file that is not compressed', async () => {
        const url = toFileURL(ps('cities.txt'));
        const result = await getDefaultVFileSystem().readFile(url);
        expect(result.getText()).toContain('San Francisco\n');
    });

    test.each`
        filename                         | expected
        ${ps('cities.not_found.txt')}    | ${oc({ code: 'ENOENT' })}
        ${ps('cities.not_found.txt.gz')} | ${oc({ code: 'ENOENT' })}
    `('readFile not found $filename', async ({ filename, expected }) => {
        const url = toFileURL(filename);
        const fs = getDefaultVFileSystem();
        await expect(fs.readFile(url)).rejects.toEqual(expected);
    });

    test.each`
        url               | expected
        ${__filename}     | ${oc({ mtimeMs: expect.any(Number), size: expect.any(Number), fileType: 1 })}
        ${ps('link.txt')} | ${oc({ mtimeMs: expect.any(Number), size: expect.any(Number), fileType: 1 }) /* links are resolved */}
    `('getStat $url', async ({ url, expected }) => {
        url = toFileURL(url);
        const fs = getDefaultVFileSystem();
        const s = await fs.stat(url);
        expect(mockConsoleLog).not.toHaveBeenCalled();
        expect(s).toEqual(expected);
        expect(s.isFile()).toBe(true);
        expect(s.isDirectory()).toBe(false);
        expect(s.isUnknown()).toBe(false);
        expect(s.eTag).toBeUndefined();
    });

    test.each`
        url           | expected
        ${__filename} | ${oc({ mtimeMs: expect.any(Number), size: expect.any(Number), fileType: 1 })}
    `('getStat with logging $url', async ({ url, expected }) => {
        url = toFileURL(url);
        const virtualFs = createVirtualFS();
        virtualFs.enableLogging();
        const fs = virtualFs.fs;
        const s = await fs.stat(url);
        expect(mockConsoleLog).toHaveBeenCalledTimes(2);
        expect(s).toEqual(expected);
        expect(s.isFile()).toBe(true);
        expect(s.isDirectory()).toBe(false);
        expect(s.isUnknown()).toBe(false);
        expect(s.eTag).toBeUndefined();
        virtualFs.dispose();
    });

    test('getStat file not found', async () => {
        const fs = getDefaultVFileSystem();
        const r = fs.stat(toFileURL(ps(__dirname, 'not-found.nf')));
        await expect(r).rejects.toEqual(oc({ code: 'ENOENT' }));
    });

    test('getStat of a server that cannot be reached', async () => {
        const fs = getDefaultVFileSystem();
        await expect(fs.stat(unreachableUrl)).rejects.toEqual(oc({ code: 'ECONNREFUSED' }));
    });

    test('writeFile', async () => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((_url) => mfs);
        using _d = virtualFs.registerFileSystemProvider(provider);
        const mockedWriteFile = vi.mocked(mfs.writeFile);
        mockedWriteFile.mockImplementation((file) => Promise.resolve({ url: file.url }));
        const fs = virtualFs.fs;
        const file = { url: new URL('file:///hello.txt'), content: 'Hello World' };
        const result = await fs.writeFile(file);
        expect(mockedWriteFile).toHaveBeenCalledTimes(1);
        expect(mockedWriteFile).toHaveBeenLastCalledWith({
            url: file.url,
            baseFilename: 'hello.txt',
            content: new Uint8Array(Buffer.from('Hello World')),
        });
        expect(result).not.toBe(file);
        expect(result).toEqual({ url: file.url, encodingChain: 'utf8' });
    });

    describe('encoding chains', () => {
        const url = new URL('mock:///words.txt');
        const bytes = (text: string, encoding?: 'utf16le') => new Uint8Array(Buffer.from(text, encoding));

        function registerProvider(): VProviderFileSystem {
            const provider = mockFileSystemProvider();
            const mfs = mockFileSystem();
            vi.mocked(provider.getFileSystem).mockReturnValue(mfs);
            vi.mocked(mfs.writeFile).mockImplementation(async (file) => ({ url: file.url }));
            virtualFs.registerFileSystemProvider(provider);
            return mfs;
        }

        test.each`
            options                                             | ref                                              | stored                                           | expected
            ${undefined}                                        | ${{}}                                            | ${{}}                                            | ${{}}
            ${'utf8, gzip'}                                     | ${{}}                                            | ${{}}                                            | ${{ encodingChain: 'utf8, gzip' }}
            ${{ encoding: 'utf8' }}                             | ${{}}                                            | ${{}}                                            | ${{ encodingChain: 'utf8' }}
            ${{ encodingChain: 'utf8, gzip', encoding: 'hex' }} | ${{}}                                            | ${{}}                                            | ${{ encodingChain: 'utf8, gzip, hex' }}
            ${undefined}                                        | ${{ encodingChain: 'utf8', encoding: 'base64' }} | ${{}}                                            | ${{ encodingChain: 'utf8, base64' }}
            ${'utf8, gzip'}                                     | ${{ encoding: 'base64' }}                        | ${{}}                                            | ${{ encodingChain: 'utf8, gzip, base64' }}
            ${undefined}                                        | ${{}}                                            | ${{ encodingChain: 'gzip', encoding: 'base64' }} | ${{ encodingChain: 'gzip', encoding: 'base64' }}
            ${{ encodingChain: 'utf8', encoding: 'hex' }}       | ${{ encodingChain: 'gzip', encoding: 'base64' }} | ${{ encodingChain: 'gzip', encoding: 'hex' }}    | ${{ encodingChain: 'utf8, hex, gzip, base64, gzip', encoding: 'hex' }}
        `('readFile joins $options, $ref, and $stored', async ({ options, ref, stored, expected }) => {
            const mfs = registerProvider();
            const file = { url, content: bytes('stored'), ...stored };
            vi.mocked(mfs.readFile).mockResolvedValue(file);
            const readOptions = typeof options === 'string' ? { encodingChain: options } : options;
            const result = await virtualFs.fs.readFile({ url, ...ref }, { ...readOptions, decode: false });
            expect(result.content).toBe(file.content);
            const { encoding, encodingChain } = result;
            expect({ encoding, encodingChain }).toEqual(expected);
            expect(mfs.readFile).toHaveBeenLastCalledWith({ url }, undefined);
        });

        test.each`
            options
            ${'utf8, gzip, base64'}
            ${{ encodingChain: 'utf8, gzip, base64' }}
            ${{ encodingChain: 'utf8, gzip', encoding: 'base64' }}
            ${{ encodingChain: 'utf8, gzip, base64', decode: true }}
            ${{ encodingChain: 'utf8, gzip, base64', decode: undefined }}
        `('readFile decodes $options', async ({ options }) => {
            const mfs = registerProvider();
            const content = gzipSync('café').toString('base64');
            vi.mocked(mfs.readFile).mockResolvedValue({ url, content });
            const result = await virtualFs.fs.readFile(url, options);
            expect(result.content).toBe('café');
            expect(result.encoding).toBeUndefined();
            expect(result.encodingChain).toBeUndefined();
        });

        test('readFile without decoding, then decode, is the same as readFile', async () => {
            const mfs = registerProvider();
            vi.mocked(mfs.readFile).mockResolvedValue({ url, content: bytes('Y2Fmw6k=') });
            const stored = await virtualFs.fs.readFile(url, { encoding: 'base64', decode: false });
            expect(stored.getText()).toBe('Y2Fmw6k=');
            expect(await stored.decode()).toEqual(await virtualFs.fs.readFile(url, 'base64'));
            expect((await stored.decode('utf8')).content).toBe('café');
        });

        test.each`
            options          | error
            ${'utf8, gzip'}  | ${'The content is not gzip.'}
            ${'utf8, rot13'} | ${'Unsupported encoding: rot13'}
        `('readFile error for $options', async ({ options, error }) => {
            const mfs = registerProvider();
            vi.mocked(mfs.readFile).mockResolvedValue({ url, content: bytes('hello') });
            await expect(virtualFs.fs.readFile(url, options)).rejects.toThrow(error);
        });

        test.each`
            file                                            | content                           | encodingChain
            ${{ content: 'café' }}                          | ${bytes('café')}                  | ${'utf8'}
            ${{ content: 'café', encoding: 'utf16le' }}     | ${bytes('\uFEFFcafé', 'utf16le')} | ${'utf16le'}
            ${{ content: bytes('café') }}                   | ${bytes('café')}                  | ${undefined}
            ${{ content: bytes('café'), encoding: 'utf8' }} | ${bytes('café')}                  | ${'utf8'}
            ${{ content: 'Y2Fmw6k=', encoding: 'base64' }}  | ${bytes('Y2Fmw6k=')}              | ${'base64, utf8'}
        `('writeFile gives the provider only bytes: $file', async ({ file, content, encodingChain }) => {
            const mfs = registerProvider();
            const ref = await virtualFs.fs.writeFile({ url, baseFilename: 'name.txt', ...file });
            const [written] = vi.mocked(mfs.writeFile).mock.lastCall || [];
            assert(written);
            const bytesWritten = new Uint8Array(Buffer.from(written.content));
            expect({ ...written, content: bytesWritten }).toEqual({ url, baseFilename: 'name.txt', content });
            expect(written.content).toBeInstanceOf(Uint8Array);
            expect(ref).toEqual({ url, encodingChain });
        });

        test('writeFile of content in base64 adds the encoding of its characters', async () => {
            registerProvider();
            const file = await createTextFileResource({ url, content: 'hello' }).encode('utf8, gzip, base64');
            const ref = await virtualFs.fs.writeFile(file);
            expect(ref.encodingChain).toBe('utf8, gzip, base64, utf8');
        });

        test('writeFile keeps what the provider gives', async () => {
            const mfs = registerProvider();
            const stored = new URL('mock:///stored.txt');
            const providerRef = {
                url: stored,
                baseFilename: 'a.txt',
                encodingChain: 'gzip',
                encoding: 'base64',
            } as const;
            vi.mocked(mfs.writeFile).mockResolvedValue(providerRef);
            const ref = await virtualFs.fs.writeFile({ url, content: 'hello' });
            expect(ref).toEqual({ ...providerRef, encodingChain: 'utf8, gzip' });
        });

        test.each`
            file                         | encodingChain
            ${'cspell-vfs:///words.txt'} | ${undefined}
            ${'cspell-vfs:///words.txt'} | ${'utf8, gzip, base64'}
            ${'chain.txt'}               | ${'utf16be'}
            ${'chain.txt'}               | ${'utf8, gzip, base64'}
            ${'chain.txt.gz'}            | ${undefined}
            ${'chain.txt.gz'}            | ${'utf16le, hex'}
        `('a read undoes a write of $encodingChain to $file', async ({ file, encodingChain }) => {
            const fs = virtualFs.fs;
            const url = toFileURL(file, toFileURL(pathToTemp('./')));
            const resource = createTextFileResource({ url, content: 'café\n' });
            await fsp.mkdir(pathToTemp('.'), { recursive: true });
            const ref = await fs.writeFile(await resource.encode(encodingChain));
            expect((await fs.readFile(ref)).getText()).toBe('café\n');
        });

        test('writeFile does not compress by file name', async () => {
            const url = toFileURL(pathToTemp('as-given.txt.gz'));
            await fsp.mkdir(pathToTemp('.'), { recursive: true });
            await virtualFs.fs.writeFile({ url, content: 'hello' });
            expect(await fsp.readFile(url, 'utf8')).toBe('hello');
        });

        test('write a compressed file, change it, and write it back', async () => {
            const fs = virtualFs.fs;
            const url = toFileURL(pathToTemp('changed.txt.gz'));
            await fsp.mkdir(pathToTemp('.'), { recursive: true });

            await fs.writeFile(await createTextFileResource({ url, content: 'one\n' }).encode('gzip'));
            expect(gunzipSync(await fsp.readFile(url)).toString()).toBe('one\n');

            const file = await fs.readFile(url);
            const changed = file.with({ content: file.getText() + 'two\n' });
            await fs.writeFile(await changed.encode('gzip'));
            expect(gunzipSync(await fsp.readFile(url)).toString()).toBe('one\ntwo\n');
            expect((await fs.readFile(url)).getText()).toBe('one\ntwo\n');
        });
    });

    describe('data: URLs', () => {
        test.each`
            url                                                        | content                  | baseFilename
            ${'data:,hello'}                                           | ${'hello'}               | ${undefined}
            ${'data:,apple,banana,cherry'}                             | ${'apple,banana,cherry'} | ${undefined}
            ${'data:text/plain;filename=a.txt,1%0A2%20#%20a,%20b%0A3'} | ${'1\n2 # a, b\n3'}      | ${'a.txt'}
            ${'data:text/plain;filename=a.txt,one%0A2'}                | ${'one\n2'}              | ${'a.txt'}
            ${'data:text/plain;charset=utf8;base64,Y2Fmw6k='}          | ${'café'}                | ${undefined}
            ${gzipDataUrl('words.txt.gz', 'compressed\n').href}        | ${'compressed\n'}        | ${'words.txt.gz'}
        `('readFile $url', async ({ url, content, baseFilename }) => {
            const file = await virtualFs.fs.readFile(new URL(url));
            expect(file.url.href).not.toContain(',');
            expect(file.getText()).toBe(content);
            expect(file.baseFilename).toBe(baseFilename);
        });

        test.each`
            url                                  | baseFilename      | encodingChain           | expected
            ${'data:,'}                          | ${undefined}      | ${undefined}            | ${undefined}
            ${'data:,old'}                       | ${'words.txt'}    | ${undefined}            | ${'words.txt'}
            ${'data:text/plain;filename=a.txt,'} | ${undefined}      | ${undefined}            | ${'a.txt'}
            ${'data:,'}                          | ${'words.txt.gz'} | ${undefined}            | ${'words.txt.gz'}
            ${'data:,'}                          | ${'words.txt'}    | ${'utf8, gzip, base64'} | ${'words.txt'}
            ${'data:,'}                          | ${'words.txt'}    | ${'utf16le'}            | ${'words.txt'}
        `(
            'a read undoes a write to $url, $baseFilename, $encodingChain',
            async ({ url, baseFilename, encodingChain, expected }) => {
                const fs = virtualFs.fs;
                const resource = createTextFileResource({ url: new URL(url), baseFilename, content: 'café\n' });
                const ref = await fs.writeFile(await resource.encode(encodingChain));
                expect(ref.url.protocol).toBe('data:');
                expect(ref.url.href).not.toBe(url);
                expect(ref.baseFilename).toBe(expected);
                const file = await fs.readFile(ref);
                expect(file.getText()).toBe('café\n');
                expect(file.baseFilename).toBe(expected);
            },
        );

        test('a file that was read has its data only in the content', async () => {
            const fs = virtualFs.fs;
            const url = new URL(
                `data:text/javascript;filename=a.js;base64,${Buffer.from('export {}').toString('base64')}`,
            );
            const file = await fs.readFile(url);
            expect(file.url.href).toBe('data:text/javascript;filename=a.js');
            expect(file.getText()).toBe('export {}');
            await expect(fs.readFile(file.url)).rejects.toThrow('Not a data url');

            const ref = await fs.writeFile(file);
            expect(ref.baseFilename).toBe('a.js');
            expect((await fs.readFile(ref)).getText()).toBe('export {}');
        });

        test.each`
            baseFilename        | mediaType
            ${'plugin.js'}      | ${'text/javascript'}
            ${'parser.wasm'}    | ${'application/wasm'}
            ${'parser.wasm.gz'} | ${'application/gzip'}
            ${'words.trie.gz'}  | ${'application/vnd.cspell.dictionary+trie.gz'}
        `('a write stores exactly the bytes it is given: $baseFilename', async ({ baseFilename, mediaType }) => {
            const content = new Uint8Array([0xff, 0xfe, 0, 1]);
            const ref = await virtualFs.fs.writeFile({ url: new URL('data:,'), baseFilename, content });
            expect(ref.url.href).toBe(`data:${mediaType};filename=${baseFilename};base64,//4AAQ==`);
            expect([...(await virtualFs.fs.readFile(ref, { decode: false })).content]).toEqual([...content]);
        });

        test.each`
            url                                | baseFilename   | expected
            ${'data:image/png;filename=a.png'} | ${undefined}   | ${'data:image/png;filename=a.png;base64,AAE='}
            ${'data:application/wasm,old'}     | ${undefined}   | ${'data:application/wasm;base64,AAE='}
            ${'data:text/plain,old'}           | ${'plugin.js'} | ${'data:text/javascript;filename=plugin.js;base64,AAE='}
            ${'data:,'}                        | ${'a.unknown'} | ${'data:text/plain;filename=a.unknown;base64,AAE='}
        `('the media type of a write to $url, $baseFilename', async ({ url, baseFilename, expected }) => {
            const content = new Uint8Array([0, 1]);
            const ref = await virtualFs.fs.writeFile({ url: new URL(url), baseFilename, content });
            expect(ref.url.href).toBe(expected);
        });

        test('the CSpellIO is not used', async () => {
            const unsupported = () => {
                throw new Error('Not supported');
            };
            const cspellIO: CSpellIO = {
                readFile: unsupported,
                writeFile: unsupported,
                readDirectory: unsupported,
                getStat: unsupported,
                getStatSync: unsupported,
                compareStats: unsupported,
                toURL: unsupported,
                toFileURL: unsupported,
                urlBasename: unsupported,
                urlDirname: unsupported,
            };
            using vfs = createVirtualFS(cspellIO);
            const ref = await vfs.fs.writeFile({ url: new URL('data:,'), baseFilename: 'a.txt', content: 'hello' });
            expect((await vfs.fs.readFile(ref)).getText()).toBe('hello');
            expect((await vfs.fs.stat(ref)).size).toBe(5);
        });

        test('stat', async () => {
            const stat = await virtualFs.fs.stat(new URL('data:text/plain;base64,Y2Fmw6k='));
            expect(stat.isFile()).toBe(true);
            expect(stat.size).toBe(5);
            expect(stat.mtimeMs).toBe(0);
        });

        test('a URL that is not valid', async () => {
            const url = new URL('data:no-comma');
            await expect(virtualFs.fs.readFile(url)).rejects.toThrow('Not a data url');
            await expect(virtualFs.fs.stat(url)).rejects.toThrow('Not a data url');
        });

        test('readDirectory is not supported', async () => {
            const url = new URL('data:,hello');
            await expect(virtualFs.fs.readDirectory(url)).rejects.toBeInstanceOf(VFSErrorUnsupportedRequest);
        });
    });

    test.each`
        url                            | writeFile | readDirectory
        ${'file:///hello.txt'}         | ${true}   | ${true}
        ${'http://example.com/a.txt'}  | ${false}  | ${false}
        ${'https://example.com/a.txt'} | ${false}  | ${false}
        ${'data:text/plain,hello'}     | ${true}   | ${false}
    `('getCapabilities $url', ({ url, writeFile, readDirectory }) => {
        const expected = { readFile: true, stat: true, writeFile, readDirectory };
        expect(virtualFs.fs.getCapabilities(new URL(url))).toEqual(oc(expected));
        expect(virtualFs.getFS(new URL(url)).getCapabilities(new URL(url))).toEqual(oc(expected));
    });

    test('fsCapabilities', () => {
        const fs = virtualFs.fs;
        const capabilities = fs.getCapabilities(new URL('file:///hello.txt'));
        expect(capabilities).toBeDefined();
        expect(capabilities.readFile).toBe(true);
        expect(capabilities.writeFile).toBe(true);
        expect(capabilities.stat).toBe(true);
        expect(capabilities.readDirectory).toBe(true);
        expect(capabilities.writeDirectory).toBe(false);
    });

    test('symbolic links', async () => {
        const linkPath = ps('link.txt');
        const linkURL = toFileURL(linkPath);
        const fs = virtualFs.fs;

        const stat = await fs.stat(linkURL);
        expect(stat.isFile()).toBe(true);
        expect(stat.isDirectory()).toBe(false);
        expect(stat.isSymbolicLink()).toBe(false);

        const result = fs.readDirectory(new URL('.', linkURL));
        await expect(result).resolves.toEqual(
            expect.arrayContaining([
                oc({
                    fileType: FileType.SymbolicLink,
                    url: linkURL,
                    name: urlBasename(linkURL),
                    dir: new URL('.', linkURL),
                }),
            ]),
        );
    });
});

function gzipDataUrl(filename: string, content: string): URL {
    return new URL(`data:application/gzip;filename=${filename};base64,${gzipSync(content).toString('base64url')}`);
}

function mockFileSystem(): VProviderFileSystem {
    const p: VProviderFileSystem = {
        providerInfo: { name: 'mockFileSystemProvider' },
        capabilities: FSCapabilityFlags.Stat | FSCapabilityFlags.ReadWrite | FSCapabilityFlags.ReadDir,
        stat: vi.fn(),
        readFile: vi.fn(),
        readDirectory: vi.fn(),
        writeFile: vi.fn(),
        dispose: vi.fn(),
        getCapabilities: vi.fn(),
        [Symbol.dispose]: vi.fn(),
    };
    return p;
}

function mockFileSystemProvider(): VFileSystemProvider {
    const p: VFileSystemProvider = {
        name: 'mockFileSystemProvider',
        getFileSystem: vi.fn(),
        dispose: vi.fn(),
    };
    return p;
}
