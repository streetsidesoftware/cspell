import assert from 'node:assert';
import { promises as fsp } from 'node:fs';
import { basename } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

import { unreachableUrl } from '@internal/test-http-server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { isGZipped } from '../common/encode-decode.js';
import { CFileResource } from '../common/index.js';
import { getDefaultCSpellIO } from '../CSpellIONode.js';
import { FileType } from '../models/Stats.js';
import { toFileURL, urlBasename } from '../node/file/url.js';
import { pathToSample as ps, pathToTemp } from '../test/test.helper.js';
import { createVirtualFS, getDefaultVFileSystem } from './CVirtualFS.js';
import { VFSErrorUnsupportedRequest } from './errors.js';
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
        ${'base64'}    | ${true}   | ${gzipSync('café')}
        ${'hex'}       | ${false}  | ${gzipSync('café')}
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
        stored       | encoding
        ${'base64'}  | ${undefined}
        ${'base64'}  | ${'utf8'}
        ${'base64'}  | ${'base64'}
        ${undefined} | ${'base64'}
    `('readFile base64 content that the provider labels as: $stored, encoding: $encoding', async (params) => {
        const { stored, encoding } = params;
        const url = new URL('mock-vfs:///base64.txt');
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((_url) => mfs);
        vi.mocked(mfs.readFile).mockResolvedValue({ url, content: 'aGVsbG8=', encoding: stored });
        using _d = virtualFs.registerFileSystemProvider(provider);
        const result = await virtualFs.fs.readFile(url, { encoding });
        expect(result.getText()).toBe('hello');
    });

    test.each`
        where       | content                            | encoding
        ${'memory'} | ${'hello'}                         | ${undefined}
        ${'memory'} | ${'hello'}                         | ${'utf16le'}
        ${'memory'} | ${'aGVsbG8='}                      | ${'base64'}
        ${'memory'} | ${Buffer.from('aGVsbG8=')}         | ${'base64'}
        ${'memory'} | ${Buffer.from('hello', 'utf16le')} | ${'utf16le'}
        ${'disk'}   | ${'hello'}                         | ${undefined}
        ${'disk'}   | ${'hello'}                         | ${'utf16le'}
        ${'disk'}   | ${'aGVsbG8='}                      | ${'base64'}
        ${'disk'}   | ${Buffer.from('aGVsbG8=')}         | ${'base64'}
        ${'disk'}   | ${Buffer.from('hello', 'utf16le')} | ${'utf16le'}
    `('read from $where with the file resource that was written, $encoding $content', async (params) => {
        const { where, content, encoding } = params;
        const url = where === 'disk' ? toFileURL(pathToTemp('written.txt')) : new URL('cspell-vfs:///written.txt');
        const file = { url, content, encoding };
        await fsp.mkdir(pathToTemp(), { recursive: true });
        await virtualFs.fs.writeFile(file);
        expect((await virtualFs.fs.readFile(file)).getText()).toBe('hello');
    });

    test('the encoding of a file in memory is in the reference from writeFile', async () => {
        const url = new URL('cspell-vfs:///base64.txt');
        const ref = await virtualFs.fs.writeFile({ url, content: 'aGVsbG8=', encoding: 'base64' });
        expect(ref.encoding).toBe('base64');
        expect((await virtualFs.fs.readFile(ref)).getText()).toBe('hello');
        expect((await virtualFs.fs.readFile(url)).getText()).toBe('aGVsbG8=');
    });

    test('readFile a file that was compressed twice', async () => {
        const url = toFileURL(pathToTemp('twice.txt.gz'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await fsp.writeFile(url, gzipSync(gzipSync('hello')));
        expect((await getDefaultVFileSystem().readFile(url)).getText()).toBe('hello');
    });

    test.each`
        content
        ${'aGVsbG8='}
        ${Buffer.from('aGVsbG8=')}
    `('readFile decodes base64 from a provider that repeats the encoding: $content', async ({ content }) => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockReturnValue(mfs);
        virtualFs.registerFileSystemProvider(provider);
        const url = new URL('mock:///words.txt');
        vi.mocked(mfs.readFile).mockResolvedValue({ url, content, encoding: 'base64' });
        expect((await virtualFs.fs.readFile(url, 'base64')).getText()).toBe('hello');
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
            content: new TextEncoder().encode(file.content),
        });
        expect(result).not.toBe(file);
        expect(result).toStrictEqual(oc({ url: file.url }));
    });

    test.each`
        content                             | encoding     | stored                | text
        ${'h\u00E9'}                        | ${undefined} | ${'68c3a9'}           | ${'h\u00E9'}
        ${'h\u00E9'}                        | ${'utf16le'} | ${'fffe6800e900'}     | ${'h\u00E9'}
        ${'aGVsbG8='}                       | ${'base64'}  | ${'614756736247383d'} | ${'hello'}
        ${Buffer.from('aGVsbG8=')}          | ${'base64'}  | ${'614756736247383d'} | ${'hello'}
        ${Buffer.from('\u4E00', 'utf16le')} | ${'utf16le'} | ${'004e'}             | ${'\u4E00'}
    `('writeFile stores $content in $encoding on disk', async ({ content, encoding, stored, text }) => {
        const url = toFileURL(pathToTemp('stored.txt'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        const ref = await virtualFs.fs.writeFile({ url, content, encoding });
        expect((await fsp.readFile(url)).toString('hex')).toBe(stored);
        expect(ref.encoding).toBe(encoding);
        expect((await virtualFs.fs.readFile(ref)).getText()).toBe(text);
    });

    test('writeFile does not compress a file because of its base filename', async () => {
        const url = toFileURL(pathToTemp('stored.txt'));
        await fsp.mkdir(new URL('.', url), { recursive: true });
        await virtualFs.fs.writeFile({ url, content: 'hi', encoding: 'utf16le', baseFilename: 'stored.txt.gz' });
        expect((await fsp.readFile(url)).toString('hex')).toBe('fffe68006900');
    });

    test.each`
        content                            | encoding       | stored
        ${'h\u00E9'}                       | ${undefined}   | ${Buffer.from('h\u00E9')}
        ${'h\u00E9'}                       | ${'utf8'}      | ${Buffer.from('h\u00E9')}
        ${'h\u00E9'}                       | ${'utf16le'}   | ${Buffer.from('fffe6800e900', 'hex')}
        ${'h\u00E9'}                       | ${'utf16be'}   | ${Buffer.from('feff006800e9', 'hex')}
        ${'aGVsbG8='}                      | ${'base64'}    | ${Buffer.from('aGVsbG8=')}
        ${'aGVsbG8'}                       | ${'base64url'} | ${Buffer.from('aGVsbG8')}
        ${Buffer.from('aGVsbG8=')}         | ${'base64'}    | ${Buffer.from('aGVsbG8=')}
        ${Buffer.from('hello', 'utf16le')} | ${'utf16le'}   | ${Buffer.from('hello', 'utf16le')}
    `('writeFile gives the provider $content in $encoding in bytes', async ({ content, encoding, stored }) => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((_url) => mfs);
        using _d = virtualFs.registerFileSystemProvider(provider);
        const url = new URL('mock-vfs:///file.txt');
        vi.mocked(mfs.writeFile).mockResolvedValue({ url });

        const ref = await virtualFs.fs.writeFile({ url, content, encoding, baseFilename: 'name.txt' });

        expect(mfs.writeFile).toHaveBeenCalledTimes(1);
        const file = vi.mocked(mfs.writeFile).mock.calls[0][0];
        expect(file).toStrictEqual({ url, content: expect.any(Uint8Array), baseFilename: 'name.txt' });
        expect(Buffer.from(file.content as Uint8Array)).toEqual(stored);
        expect(ref.encoding).toBe(encoding);
    });

    test('writeFile ignores an encoding that the provider returns', async () => {
        const provider = mockFileSystemProvider();
        const mfs = mockFileSystem();
        vi.mocked(provider.getFileSystem).mockImplementation((_url) => mfs);
        using _d = virtualFs.registerFileSystemProvider(provider);
        const url = new URL('mock-vfs:///file.txt');
        vi.mocked(mfs.writeFile).mockResolvedValue({ url, encoding: 'hex' });
        const ref = await virtualFs.fs.writeFile({ url, content: 'aGVsbG8=', encoding: 'base64' });
        expect(ref.encoding).toBe('base64');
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
