import * as path from 'node:path';
import streamConsumers from 'node:stream/consumers';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { toFileURL } from '@cspell/url';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { pathPackageRoot } from '../test/test.helper.js';
import { asyncIterableToArray } from './async.js';
import { IOError } from './errors.js';
import {
    getFileSize,
    isDir,
    isFile,
    isNotDir,
    readFileInfo,
    readFileListFile,
    readFileListFiles,
    relativeToCwd,
    resolveFilename,
    resolveFilenameToUrl,
    toMessageFileName,
} from './fileHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

vi.mock('node:stream/consumers', () => ({ default: { text: vi.fn() } }));

const packageRoot = pathPackageRoot;
const fixtures = path.join(packageRoot, 'fixtures/fileHelper');
const fileListFile = path.join(fixtures, 'file-list.txt');
const fileListFile2 = path.join(fixtures, 'nested/file-list-2.txt');

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const r = path.resolve;

describe('fileHelper', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('readFileListFile', async () => {
        try {
            const files = ['a', 'b', 'c'];
            const mockStreamConsumersText = vi.mocked(streamConsumers.text);
            mockStreamConsumersText.mockImplementation(async () => files.join('\n'));
            const pResult = readFileListFile('stdin');
            const r = await pResult;
            expect(r).toEqual(files.map((f) => path.resolve(f)));
        } finally {
            process.stdin.isTTY = true;
        }
    });

    test('readFileListFile keeps leading spaces', async () => {
        const mockStreamConsumersText = vi.mocked(streamConsumers.text);
        mockStreamConsumersText.mockImplementation(async () => ' notes/readme.txt \r\n\r\nb\r\n');
        const r = await readFileListFile('stdin');
        expect(r).toEqual([path.resolve(' notes/readme.txt'), path.resolve('b')]);
    });

    test('readFileListFiles', async () => {
        const files = ['file1', '../file2', 'dir/file3', 'nested/file2.txt'];
        const r = await asyncIterableToArray(readFileListFiles([fileListFile, fileListFile2]));
        expect(r).toEqual(files.map((f) => path.resolve(fixtures, f)));
    });

    test('readFileListFiles Error', () => {
        const r = asyncIterableToArray(readFileListFiles(['not-found.txt']));
        return expect(r).rejects.toEqual(oc({ message: 'Error reading file list from: "not-found.txt"' }));
    });

    test.each`
        filename                                                | handleNotFound | expected
        ${__dirname}                                            | ${true}        | ${{ filename: __dirname, text: '', errorCode: 'EISDIR' }}
        ${'not_found'}                                          | ${true}        | ${{ filename: r(__dirname, 'not_found'), text: '', errorCode: 'ENOENT' }}
        ${__filename}                                           | ${true}        | ${oc({ filename: __filename, text: expect.stringMatching(/.+\n/) })}
        ${__filename}                                           | ${false}       | ${oc({ filename: __filename, text: expect.stringMatching(/.+\n/) })}
        ${'file://' + path.relative(process.cwd(), __filename)} | ${false}       | ${oc({ filename: __filename, text: expect.stringMatching(/this bit of text/) })}
    `('readFile handle $filename $handleNotFound', async ({ filename, handleNotFound, expected }) => {
        filename = filename.startsWith('file:') ? filename : path.relative(process.cwd(), r(__dirname, filename));
        await expect(readFileInfo(filename, undefined, handleNotFound)).resolves.toEqual(expected);
    });

    test.each`
        filename       | expected
        ${__dirname}   | ${IOError}
        ${'not_found'} | ${IOError}
    `('readFile errors $filename', async ({ filename, expected }) => {
        filename = r(__dirname, filename);
        await expect(readFileInfo(filename, undefined, false)).rejects.toThrow(expected);
    });

    test.each`
        filename       | expected
        ${__filename}  | ${true}
        ${__dirname}   | ${false}
        ${'not_found'} | ${false}
    `('isFile $filename', async ({ filename, expected }) => {
        filename = r(__dirname, filename);
        expect(await isFile(filename)).toBe(expected);
    });

    test.each`
        filename       | expected
        ${__filename}  | ${false}
        ${__dirname}   | ${true}
        ${'not_found'} | ${false}
    `('isDir $filename', async ({ filename, expected }) => {
        filename = r(__dirname, filename);
        expect(await isDir(filename)).toBe(expected);
    });

    test.each`
        filename       | expected
        ${__filename}  | ${true}
        ${__dirname}   | ${false}
        ${'not_found'} | ${true}
    `('isDir $filename', async ({ filename, expected }) => {
        filename = r(__dirname, filename);
        expect(await isNotDir(filename)).toBe(expected);
    });

    test.each`
        filename               | cwd          | expected
        ${__filename}          | ${undefined} | ${__filename}
        ${__dirname}           | ${undefined} | ${__dirname}
        ${'not_found'}         | ${__dirname} | ${path.join(__dirname, 'not_found')}
        ${'not_found'}         | ${undefined} | ${path.resolve('not_found')}
        ${' notes/readme.txt'} | ${__dirname} | ${path.join(__dirname, ' notes/readme.txt')}
        ${'stdin'}             | ${undefined} | ${'stdin://'}
        ${'file://file.txt'}   | ${undefined} | ${path.resolve('file.txt')}
        ${'stdin://source.ts'} | ${undefined} | ${pathToFileURL('source.ts').href.replace(/^file:/, 'stdin:')}
    `('resolveFilename $filename $cwd', async ({ filename, cwd, expected }) => {
        expect(resolveFilename(filename, cwd)).toBe(expected);
    });

    test.each`
        filename               | cwd          | expected
        ${__filename}          | ${undefined} | ${pathToFileURL(__filename)}
        ${__dirname}           | ${undefined} | ${pathToFileURL(__dirname)}
        ${'not_found'}         | ${__dirname} | ${toFileURL('not_found', __dirname)}
        ${'not_found'}         | ${undefined} | ${pathToFileURL('not_found')}
        ${'stdin'}             | ${undefined} | ${'stdin://'}
        ${'file://file.txt'}   | ${undefined} | ${pathToFileURL('file.txt')}
        ${'stdin://source.ts'} | ${undefined} | ${pathToFileURL('source.ts').href.replace(/^file:/, 'stdin:')}
    `('resolveFilenameToUrl $filename $cwd', async ({ filename, cwd, expected }) => {
        expect(resolveFilenameToUrl(filename, cwd).href).toBe(expected.toString());
    });

    test.each`
        filename        | expected
        ${__filename}   | ${expect.any(Number)}
        ${fileListFile} | ${expect.any(Number)}
    `('getFileSize $filename', async ({ filename, expected }) => {
        const size = await getFileSize(filename);
        expect(size).toEqual(expected);
        expect(size).toBeGreaterThan(0);
    });

    test('getFileSize returns correct size for known file', async () => {
        const size = await getFileSize(__filename);
        expect(size).toBeGreaterThan(0);
        expect(typeof size).toBe('number');
    });

    test.each`
        filename       | errorType
        ${'not_found'} | ${Error}
    `('getFileSize errors $filename', async ({ filename, errorType }) => {
        filename = r(__dirname, filename);
        await expect(getFileSize(filename)).rejects.toThrow(errorType);
    });

    const remoteUrl = 'https://user:pw@example.com/project/cspell.json?token=abc#top';
    const remoteClean = 'https://example.com/project/cspell.json';
    const remoteCwd = 'https://example.com/project/';

    test.each`
        filename                               | cwd                       | expected
        ${remoteUrl}                           | ${'file:///project/'}     | ${remoteClean}
        ${remoteUrl}                           | ${'file:///project/sub/'} | ${remoteClean}
        ${remoteUrl}                           | ${'file:///other/'}       | ${remoteClean}
        ${new URL(remoteUrl)}                  | ${'file:///project/'}     | ${remoteClean}
        ${'data:text/plain,a'}                 | ${'file:///project/'}     | ${'data:text/plain,a'}
        ${'https://other.com/project/x.json'}  | ${remoteCwd}              | ${'https://other.com/project/x.json'}
        ${'https://example.com:8080/x.json'}   | ${remoteCwd}              | ${'https://example.com:8080/x.json'}
        ${'http://example.com/project/x.json'} | ${remoteCwd}              | ${'http://example.com/project/x.json'}
        ${'file:///project/a.ts'}              | ${remoteCwd}              | ${'file:///project/a.ts'}
    `(
        'relativeToCwd shows a URL with another protocol or host as its cleaned href: $filename from $cwd',
        ({ filename, cwd, expected }) => {
            expect(relativeToCwd(filename, cwd)).toBe(expected);
        },
    );

    test.each`
        filename                              | cwd                       | expected
        ${'src/file.ts'}                      | ${'file:///project/'}     | ${'src/file.ts'}
        ${'file:///project/a/file.ts'}        | ${'file:///project/'}     | ${'a/file.ts'}
        ${remoteUrl}                          | ${remoteCwd}              | ${'cspell.json'}
        ${'sub/cspell.json'}                  | ${remoteCwd}              | ${'sub/cspell.json'}
        ${'https://example.com/other/x.json'} | ${remoteCwd}              | ${'https://example.com/other/x.json'}
        ${'../up/cspell.json'}                | ${remoteCwd}              | ${'https://example.com/up/cspell.json'}
        ${'stdin:///project/file.txt'}        | ${'file:///project/'}     | ${'file.txt'}
        ${'stdin:///project/file.txt'}        | ${'file:///project/sub/'} | ${'stdin:///project/file.txt'}
        ${'stdin:///other/deep/x.txt'}        | ${'file:///project/'}     | ${'/other/deep/x.txt'}
    `(
        'relativeToCwd shows a name on the same host, or a stdin name, relative to cwd unless it is outside: $filename from $cwd',
        ({ filename, cwd, expected }) => {
            expect(relativeToCwd(filename, cwd)).toBe(expected);
        },
    );

    test.each`
        filename                       | cwd
        ${resolveFilename('stdin')}    | ${process.cwd()}
        ${resolveFilename('stdin:')}   | ${process.cwd()}
        ${resolveFilename('stdin://')} | ${process.cwd()}
        ${'stdin:///'}                 | ${'file:///project/'}
        ${'stdin:///project/'}         | ${'file:///project/'}
    `('relativeToCwd shows a stdin URL without a file name as stdin: $filename', ({ filename, cwd }) => {
        expect(relativeToCwd(filename, cwd)).toBe('stdin');
    });
});

describe('toMessageFileName', () => {
    test.each`
        file                                                             | expected
        ${'https://user:pass@example.com/cspell.json?token=abc#section'} | ${'https://example.com/cspell.json'}
        ${new URL('https://example.com/configs/cspell.json?token=abc')}  | ${'https://example.com/configs/cspell.json'}
        ${path.join(process.cwd(), 'configs', 'cspell.json')}            | ${'configs/cspell.json'}
        ${pathToFileURL(path.join(process.cwd(), 'cspell.json'))}        | ${'cspell.json'}
        ${path.resolve('/outside/cspell.json')}                          | ${path.resolve('/outside/cspell.json')}
    `('$file', ({ file, expected }) => {
        expect(toMessageFileName(file)).toBe(expected);
    });
});

describe('relativeToCwd', () => {
    test.each`
        file                                                  | expected
        ${path.join(process.cwd(), 'configs', 'cspell.json')} | ${'configs/cspell.json'}
        ${path.resolve('/outside/cspell.json')}               | ${path.resolve('/outside/cspell.json')}
    `('$file', ({ file, expected }) => {
        expect(relativeToCwd(file)).toBe(expected);
    });

    test('a URL with a query', () => {
        expect(relativeToCwd(new URL('https://example.com/a/cspell.json?token=abc'))).not.toContain('token');
    });
});
