import assert from 'node:assert';
import { promises as fsp } from 'node:fs';
import { basename } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

import { unreachableUrl } from '@internal/test-http-server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { isGZipped } from '../common/encode-decode.js';
import { CFileResource } from '../common/index.js';
import type { CSpellIO } from '../CSpellIO.js';
import { CSpellIONode, getDefaultCSpellIO } from '../CSpellIONode.js';
import type { BufferEncoding, ReadFileOptions, TextFileResource } from '../models/index.js';
import { FileType } from '../models/Stats.js';
import { toFileURL, urlBasename } from '../node/file/url.js';
import { pathToSample as ps, pathToTemp } from '../test/test.helper.js';
import { createVirtualFS, getDefaultVFileSystem } from './CVirtualFS.js';
import { VFSErrorUnsupportedRequest } from './errors.js';
import type { UrlOrReference } from './VFileSystem.js';
import { FSCapabilityFlags } from './VFileSystem.js';
import type { VFileSystemProvider, VirtualFS, VProviderFileSystem } from './VirtualFS.js';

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
        encoding                | expected
        ${'base64'}             | ${gzipSync('café')}
        ${'gzip, base64'}       | ${Buffer.from('café')}
        ${'utf8, gzip, base64'} | ${'café'}
    `('readFile decodes compressed content in base64, encoding: $encoding', async ({ encoding, expected }) => {
        const url = toFileURL(pathToTemp('compressed.base64.txt'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, gzipSync('café').toString('base64'));
        const { content } = await getDefaultVFileSystem().readFile(url, encoding);
        expect(typeof content).toBe(typeof expected);
        expect([...content]).toEqual([...expected]);
    });

    test('readFile without decoding', async () => {
        const io = getDefaultVFileSystem();
        const url = toFileURL(pathToTemp('not-decoded.txt.gz'));
        const stored = gzipSync('café');
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, stored);
        const file = await io.readFile(url, { encoding: 'utf8', decode: false });
        expect([...file.content]).toEqual([...stored]);
        expect(file.encodingChain).toBe('utf8');
        expect(file.encoding).toBeUndefined();
        const decoded = await file.decode();
        expect(decoded.content).toBe('café');
        expect(decoded.content).toBe((await io.readFile(url, 'utf8')).content);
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
        content                                 | encoding                | expected   | expectedChain
        ${'hello'}                              | ${undefined}            | ${'hello'} | ${'utf8'}
        ${'hello'}                              | ${'utf16le'}            | ${'hello'} | ${'utf16le'}
        ${'aGVsbG8='}                           | ${'base64'}             | ${'hello'} | ${'base64, utf8'}
        ${gzipSync('hello').toString('base64')} | ${'utf8, gzip, base64'} | ${'hello'} | ${'utf8, gzip, base64, utf8'}
        ${Buffer.from('aGVsbG8=')}              | ${'base64'}             | ${'hello'} | ${'base64'}
        ${Buffer.from('hello')}                 | ${undefined}            | ${'hello'} | ${undefined}
    `('writeFile a virtual file, $content in $encoding', async (params) => {
        const { content, encoding, expected, expectedChain } = params;
        const url = new URL('cspell-vfs:///written.txt');
        const ref = await virtualFs.fs.writeFile({ url, content, encoding });
        expect(ref.encodingChain).toBe(expectedChain);
        expect(ref.encoding).toBeUndefined();
        expect((await virtualFs.fs.readFile(ref)).getText()).toBe(expected);
        const stored = await virtualFs.fs.readFile(url, { decode: false });
        expect(stored.content).toBeInstanceOf(Uint8Array);
        expect(stored.encoding).toBeUndefined();
        expect(stored.encodingChain).toBeUndefined();
    });

    test('readFile decompresses a file once', async () => {
        const url = toFileURL(pathToTemp('twice.txt.gz'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, gzipSync(gzipSync('hello')));
        const file = await getDefaultVFileSystem().readFile(url);
        expect([...file.content]).toEqual([...gzipSync('hello')]);
        expect((await file.decode()).getText()).toBe('hello');
    });

    test.each`
        options
        ${undefined}
        ${{ decode: false }}
    `('readFile gives a file resource that can decode and encode, options: $options', async ({ options }) => {
        const file = await getDefaultVFileSystem().readFile(toFileURL(ps('cities.txt')), options);
        const encoded = await file.encode('utf8, gzip, base64');
        expect((await encoded.decode()).getText()).toBe(file.getText());
    });

    test('a `CSpellIO` does not need to return `decode` and `encode`', async () => {
        const url = new URL('file:///words.txt');
        const plainFile: TextFileResource = {
            url,
            content: 'hello',
            getText: () => 'hello',
            getBytes: async () => new TextEncoder().encode('hello'),
        };
        const readFile = async (_url: string | UrlOrReference, _options?: BufferEncoding | ReadFileOptions) =>
            plainFile;
        const io: Pick<CSpellIO, 'readFile'> = { readFile };

        const { fs } = createVirtualFS(Object.assign(new CSpellIONode(), io));
        const file = await fs.readFile(url);
        expect(file.getText()).toBe('hello');
        expect((await file.encode('base64')).content).toBe('aGVsbG8=');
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
            getDefaultCSpellIO().readFile(
                ref instanceof URL ? fileUrl : { url: fileUrl, baseFilename: ref.baseFilename },
                options,
            );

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

        test('adds the encoding of the provider after the one of the caller', async () => {
            const content = Buffer.from(gzipSync('hello').toString('base64'));
            registerProvider(async () => ({ url, content, encoding: 'base64' }));
            expect((await virtualFs.fs.readFile(url, 'utf8, gzip')).content).toBe('hello');

            const file = await virtualFs.fs.readFile(url, { encodingChain: 'utf8, gzip', decode: false });
            expect(file.content).toBe(content);
            expect(file.encodingChain).toBe('utf8, gzip');
            expect(file.encoding).toBe('base64');
            expect((await file.decode()).content).toBe('hello');
        });

        test('adds the encoding chain of the provider after the one of the caller', async () => {
            const content = Buffer.from(gzipSync('aGVsbG8=')).toString('hex');
            registerProvider(async () => ({ url, content, encodingChain: 'base64, gzip', encoding: 'hex' }));
            expect((await virtualFs.fs.readFile(url, 'utf8')).content).toBe('hello');

            const file = await virtualFs.fs.readFile(url, { encoding: 'utf8', decode: false });
            expect(file.encodingChain).toBe('utf8, base64, gzip');
            expect(file.encoding).toBe('hex');
        });

        test.each`
            options
            ${'utf8, base64'}
            ${{ encodingChain: 'utf8, base64' }}
            ${{ encodingChain: 'utf8', encoding: 'base64' }}
        `('uses the encodings in the options instead of the ones in the reference: $options', async ({ options }) => {
            registerProvider(async () => ({ url, content: 'aGVsbG8=' }));
            const ref = { url, encodingChain: 'utf8, gzip', encoding: 'hex' } as const;
            expect((await virtualFs.fs.readFile(ref, options)).content).toBe('hello');
        });

        test('uses the encoding the provider gives', async () => {
            registerProvider(async () => ({ url, content: new Uint8Array(utf16), encoding: 'utf16le' }));
            expect((await virtualFs.fs.readFile(url)).getText()).toBe('一月');
            expect((await virtualFs.fs.readFile(url, 'utf8')).getText()).toBe('一月');
        });

        test('gives the provider the URL, the base filename, and the signal', async () => {
            const mfs = registerProvider(async () => ({ url, content: 'hello' }));
            const { signal } = new AbortController();
            await virtualFs.fs.readFile({ url, baseFilename: 'name.txt' }, { signal });
            expect(mfs.readFile).toHaveBeenLastCalledWith({ url, baseFilename: 'name.txt' }, { signal });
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
            content: new TextEncoder().encode('Hello World'),
        });
        expect(result).not.toBe(file);
        expect(result).toEqual({ url: file.url, encodingChain: 'utf8' });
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
