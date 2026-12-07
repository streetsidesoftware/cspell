import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { getActiveResourcesInfo } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import util from 'node:util';

import { parse } from 'comment-json';
import type { VFileSystemProvider } from 'cspell-io';
import { createRedirectProvider, createVirtualFS } from 'cspell-io';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { pathRepoTestFixturesURL } from '../../test-util/index.mjs';
import { EnvNoAccessError, EnvNotSetError, InvalidUrlError } from './filePathErrors.js';
import { FileResolver, patchFilename, resolveRelativeTo } from './resolveFile.js';
import { isFileURL, toFilePathOrHref, toURL } from './url.js';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function debugOut(...args: Parameters<typeof util.format>) {
    // Use a function like this one when debugging inside an AsyncHook callback
    fs.writeFileSync(2, `${util.format(...args)}\n`);
}

interface Config {
    import: string[];
}

const issuesFolderURL = new URL('issues/', pathRepoTestFixturesURL);
const notFoundURL = new URL('not-found/', pathRepoTestFixturesURL);

const defaultConfigFile = require.resolve('@cspell/cspell-bundled-dicts/cspell-default.json');
const defaultConfigLocation = path.dirname(defaultConfigFile);

const config = readConfig(defaultConfigFile);

const notFound = '1fgh0dld6y56cr1wls.r9bp0ckc00ds0gna.json';
const userNotFound = path.join('~', notFound);

const rr = {
    '@cspell/dict-cpp/cspell-ext.json': require.resolve('@cspell/dict-cpp/cspell-ext.json'),
    vitest: require.resolve('vitest'),
};

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const sm = (s: string | RegExp) => expect.stringMatching(s);

// leakedHandles.set({ fullStack: true, timeout: 1000 });

// Force quit after 5 minutes.
setTimeout(
    () => {
        debugOut('Failed to quit in 1 minute: %o', getActiveResourcesInfo());
        process.exitCode = 1;
        throw new Error('Failed to quit in 1 minute');
    },
    1000 * 60 * 1,
);

describe('Validate resolveFile', () => {
    const redirects: [VFileSystemProvider, ...VFileSystemProvider[]] = [
        createRedirectProvider('google', new URL('https://google.com/'), notFoundURL),
    ];
    let vfs = createVirtualFS();
    vfs.registerFileSystemProvider(...redirects);
    let resolver = new FileResolver(vfs.fs);

    afterEach(() => {
        vfs = createVirtualFS();
        resolver = new FileResolver(vfs.fs);
        vi.unstubAllEnvs();
    });

    test('an error names the resolved filename and the filename as written', async () => {
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const filename = './${env:CSPELL_TEST_UNSET}/file.txt';
        const r = await resolver.resolveFile(filename, __dirname);
        expect(r.filename).toBe(path.join(__dirname, '${env:CSPELL_TEST_UNSET}', 'file.txt'));
        expect(r.errors).toEqual([new EnvNotSetError(['CSPELL_TEST_UNSET'], r.filename, filename)]);
    });

    test('a filename that is not a valid URL is reported, not thrown', async () => {
        const filename = 'https://bad host/reporter.js';
        const r = await resolver.resolveFile(filename, __dirname);
        expect(r).toEqual(oc({ filename, found: false, errors: [new InvalidUrlError(filename, filename)] }));
    });

    interface ResolveFileTest {
        filename: string;
        relativeTo: string | URL;
        expected: string;
        found: boolean;
    }

    test.each`
        filename                                      | relativeTo                        | expected                                           | found
        ${__filename}                                 | ${__dirname}                      | ${__filename}                                      | ${true}
        ${'.' + path.sep + path.basename(__filename)} | ${__dirname}                      | ${__filename}                                      | ${true}
        ${'.' + path.sep + path.basename(__filename)} | ${pathToFileURL(__dirname + '/')} | ${__filename}                                      | ${true}
        ${'.' + path.sep + path.basename(__filename)} | ${pathToFileURL(__dirname)}       | ${__filename}                                      | ${true}
        ${'.' + path.sep + 'my-file.txt'}             | ${pathToFileURL(__filename)}      | ${path.resolve(__dirname, 'my-file.txt')}          | ${false}
        ${'.' + path.sep + 'search.ts'}               | ${pathToFileURL(__filename)}      | ${path.resolve(__dirname, 'search.ts')}            | ${true}
        ${'.' + path.sep + notFound}                  | ${__dirname}                      | ${path.resolve(__dirname, notFound)}               | ${false}
        ${path.relative(__dirname, __filename)}       | ${__dirname}                      | ${__filename}                                      | ${true}
        ${'@cspell/dict-cpp/cspell-ext.json'}         | ${__dirname}                      | ${rr['@cspell/dict-cpp/cspell-ext.json']}          | ${true}
        ${'cspell-ext.json'}                          | ${__dirname}                      | ${'cspell-ext.json'}                               | ${false}
        ${'vitest'}                                   | ${__dirname}                      | ${rr['vitest']}                                    | ${true}
        ${userNotFound}                               | ${__dirname}                      | ${path.resolve(path.join(os.homedir(), notFound))} | ${false}
        ${'https://google.com/file.txt'}              | ${__dirname}                      | ${'https://google.com/file.txt'}                   | ${false}
        ${'file.txt'}                                 | ${'https://google.com'}           | ${'https://google.com/file.txt'}                   | ${false}
        ${'file.txt'}                                 | ${'https://google.com/search'}    | ${'https://google.com/file.txt'}                   | ${false}
    `('resolveFile $filename rel $relativeTo', async ({ filename, relativeTo, expected, found }: ResolveFileTest) => {
        const r = await resolver.resolveFile(filename, relativeTo);
        expect(r.filename).toBe(expected);
        expect(r.found).toBe(found);
    });

    test.each(
        config.import
            .map((f) => ({
                filename: f,
                relativeTo: defaultConfigLocation,
                expected: require.resolve(f, { paths: [defaultConfigLocation] }),
                found: true,
            }))
            .map(({ filename, relativeTo, expected, found }) => [filename, relativeTo, expected, found]),
    )('resolveFile "%s" rel "%s"', async (filename: string, relativeTo: string, expected: string, found: boolean) => {
        const r = await resolver.resolveFile(filename, relativeTo);
        expect(r.filename).toBe(expected);
        expect(r.found).toBe(found);
    });

    const urlIssue5034 = new URL('issue-5034/.cspell.json', issuesFolderURL);

    test.each`
        filename                               | relativeTo                                                | expected                               | found
        ${'./frontend/src/cspell.config.yaml'} | ${urlIssue5034.href}                                      | ${sm(/src[/\\]cspell\.config\.yaml$/)} | ${true}
        ${'./frontend/src/cspell.config.yaml'} | ${new URL('cspell.json', urlIssue5034).href}              | ${sm(/src[/\\]cspell\.config\.yaml$/)} | ${true}
        ${'@cspell/dict-fr-fr'}                | ${new URL('frontend/src/cspell.json', urlIssue5034).href} | ${sm(/cspell-ext\.json$/)}             | ${true}
        ${'@cspell/dict-mnemonics'}            | ${new URL('frontend/src/cspell.json', urlIssue5034).href} | ${sm(/cspell-ext\.json$/)}             | ${true}
    `('resolveFile $filename rel $relativeTo', async ({ filename, relativeTo, expected, found }) => {
        const r = await resolver.resolveFile(filename, toURL(relativeTo));
        expect(r.filename).toEqual(expected);
        expect(r.found).toBe(found);
        expect(r.warning).toBeUndefined();
    });

    // Due to a circular reference it is not possible to make a dependency upon the issue.
    const frExtFound = fs.existsSync(new URL('frontend/node_modules/@cspell/dict-fr-fr/cspell-ext.json', urlIssue5034));

    test.each`
        filename                                                        | relativeTo           | expected                   | found
        ${'./frontend/node_modules/@cspell/dict-fr-fr/cspell-ext.json'} | ${urlIssue5034.href} | ${sm(/cspell-ext\.json$/)} | ${frExtFound}
    `('resolveFile $filename rel $relativeTo', async ({ filename, relativeTo, expected, found }) => {
        const r = await resolver.resolveFile(filename, toURL(relativeTo));
        expect(r.filename).toEqual(expected);
        expect(r.found).toBe(found);
        expect(r.warning).toBeUndefined();
    });

    test.each`
        filename                                                 | relativeTo                                                | expected                   | found   | warning                                    | method
        ${'node_modules/@cspell/dict-mnemonics/cspell-ext.json'} | ${new URL('frontend/src/cspell.json', urlIssue5034).href} | ${sm(/cspell-ext\.json$/)} | ${true} | ${expect.stringContaining('node_modules')} | ${'tryLegacyResolve'}
        ${'@cspell/dict-mnemonics'}                              | ${new URL('frontend/src/cspell.json', urlIssue5034).href} | ${sm(/cspell-ext\.json$/)} | ${true} | ${undefined}                               | ${'tryCreateRequire'}
        ${'node_modules/@cspell/dict-mnemonics'}                 | ${new URL('frontend/src/cspell.json', urlIssue5034).href} | ${sm(/cspell-ext\.json$/)} | ${true} | ${expect.stringContaining('node_modules')} | ${'tryLegacyResolve'}
    `(
        'resolveFile $filename rel $relativeTo with warning',
        async ({ filename, relativeTo, expected, found, warning, method }) => {
            const r = await resolver.resolveFile(filename, relativeTo);
            // console.error('r %o', r);
            expect(r.filename).toEqual(expected);
            expect(r.found).toBe(found);
            expect(r.warning).toEqual(warning);
            expect(r.method).toEqual(method);
        },
    );

    test.each`
        url                              | expected
        ${'/User/home'}                  | ${false}
        ${'file:///User/home'}           | ${true}
        ${import.meta.url}               | ${true}
        ${new URL('.', import.meta.url)} | ${true}
    `('isFileURL $url', ({ url, expected }) => {
        expect(isFileURL(url)).toBe(expected);
    });

    test.each`
        url                     | relativeTo                     | expected
        ${'/User/home'}         | ${import.meta.url}             | ${oc({ filename: r('/User/home'), found: false })}
        ${uh('/User/not-home')} | ${import.meta.url}             | ${oc({ filename: fileURLToPath(u('/User/not-home')), found: false })}
        ${import.meta.url}      | ${import.meta.url}             | ${oc({ filename: toFilePathOrHref(new URL(import.meta.url)), found: true })}
        ${'file.txt'}           | ${'https://google.com'}        | ${oc({ filename: 'https://google.com/file.txt', found: false })}
        ${'@cspell/dict-de-de'} | ${'data:,Hello%2C%20World%21'} | ${undefined}
    `('tryUrl $url $relativeTo', async ({ url, relativeTo, expected }) => {
        expect(await resolver.tryUrl(url, relativeTo)).toEqual(expected);
    });
});

describe('resolveRelativeTo', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test('should resolve a filename to a URL', () => {
        const filename = '/path/to/file.txt';
        const relativeTo = 'https://example.com';
        const result = resolveRelativeTo(filename, relativeTo).filename;
        expect(result).toBe('https://example.com/path/to/file.txt');
    });

    test('should resolve a relative path to a URL', () => {
        const filename = '../file.txt';
        const relativeTo = 'https://example.com/path/to/';
        const result = resolveRelativeTo(filename, relativeTo).filename;
        expect(result).toBe('https://example.com/path/file.txt');
    });

    test('should resolve a URL to a URL', () => {
        const filename = 'https://example.com/file.txt';
        const relativeTo = 'https://example.com/path/to/';
        const result = resolveRelativeTo(filename, relativeTo).filename;
        expect(result).toBe('https://example.com/file.txt');
    });

    test('should resolve a filename with environment variables', () => {
        vi.stubEnv('HOME', '/user');
        vi.stubEnv('PROJECTS', 'projects');
        const filename = '${env:HOME}/${env:PROJECTS}/cspell/file.txt';
        const relativeTo = 'https://example.com';
        const result = resolveRelativeTo(filename, relativeTo);
        expect(result.filename).toBe('https://example.com/user/projects/cspell/file.txt');
        expect(result.errors).toEqual([]);
    });

    test('keeps an environment variable that is not set', () => {
        vi.stubEnv('PROJECTS', undefined);
        const filename = '/${env:PROJECTS}/file.txt';
        const relativeTo = 'https://example.com';
        const result = resolveRelativeTo(filename, relativeTo);
        const resolved = 'https://example.com/$%7Benv:PROJECTS%7D/file.txt';
        expect(result.filename).toBe(resolved);
        expect(result.errors).toEqual([new EnvNotSetError(['PROJECTS'], resolved, filename)]);
    });

    test('one error lists every unset variable', () => {
        vi.stubEnv('PROJECTS', undefined);
        vi.stubEnv('TEAM', undefined);
        const result = resolveRelativeTo('/${env:PROJECTS}/${env:TEAM}/${env:PROJECTS}.txt', 'https://example.com');
        expect(result.errors.map((error) => error.message)).toEqual([
            'environment variables "PROJECTS" and "TEAM" are not set',
        ]);
    });

    test('keeps an environment variable Deno does not allow reading', () => {
        vi.stubEnv('PROJECTS', 'projects');
        vi.stubGlobal('Deno', { permissions: { querySync: () => ({ state: 'prompt' }) } });
        const filename = '/${env:PROJECTS}/file.txt';
        const relativeTo = 'https://example.com';
        const result = resolveRelativeTo(filename, relativeTo);
        const resolved = 'https://example.com/$%7Benv:PROJECTS%7D/file.txt';
        expect(result.filename).toBe(resolved);
        expect(result.errors).toEqual([new EnvNoAccessError(['PROJECTS'], resolved, filename)]);
    });

    test('keeps a name on Object.prototype', () => {
        const filename = '/${env:constructor}/file.txt';
        const relativeTo = 'https://example.com';
        const result = resolveRelativeTo(filename, relativeTo);
        const resolved = 'https://example.com/$%7Benv:constructor%7D/file.txt';
        expect(result.filename).toBe(resolved);
        expect(result.errors).toEqual([new EnvNotSetError(['constructor'], resolved, filename)]);
    });

    test('resolve a filename with a nested environment variable', () => {
        vi.stubEnv('OUTSIDE', '${env: INSIDE}');
        vi.stubEnv('INSIDE', '${env:HOME}');
        const filename = '/${env:OUTSIDE}/cspell/file.txt';
        const relativeTo = 'https://example.com';
        const result = resolveRelativeTo(filename, relativeTo).filename;
        expect(result).toBe('https://example.com/$%7Benv:%20INSIDE%7D/cspell/file.txt');
    });

    test('should resolve a filename with tilde (~)', () => {
        const filename = '~/file.txt';
        const relativeTo = pathToFileURL(import.meta.url);
        const result = resolveRelativeTo(filename, relativeTo).filename;
        expect(result).toBe(path.resolve(os.homedir(), 'file.txt'));
    });

    test('should resolve a filename `${cwd}`', () => {
        const filename = '${cwd}/file.txt';
        const relativeTo = pathToFileURL(import.meta.url);
        const result = resolveRelativeTo(filename, relativeTo).filename;
        expect(result).toBe(path.resolve(process.cwd(), 'file.txt'));
    });

    test('reports a URL that is not valid', () => {
        const filename = 'https://bad host/words.txt';
        const result = resolveRelativeTo(filename, 'https://example.com');
        expect(result).toEqual({ filename, errors: [new InvalidUrlError(filename, filename)] });
    });

    test('reports an unset variable that leaves a URL that is not valid', () => {
        vi.stubEnv('CSPELL_TEST_HOST', undefined);
        const filename = 'https://${env:CSPELL_TEST_HOST}/words.txt';
        const result = resolveRelativeTo(filename, 'https://example.com');
        expect(result).toEqual({
            filename,
            errors: [
                new EnvNotSetError(['CSPELL_TEST_HOST'], filename, filename),
                new InvalidUrlError(filename, filename),
            ],
        });
    });
});

describe('patchFilename', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test.each`
        filename                                                                      | expectedFilename                                           | notSet
        ${'/path/file.txt'}                                                           | ${'/path/file.txt'}                                        | ${[]}
        ${'${unknown}/file.txt'}                                                      | ${'${unknown}/file.txt'}                                   | ${[]}
        ${'${env:CSPELL_TEST_SET}/file.txt'}                                          | ${'set/file.txt'}                                          | ${[]}
        ${'${env:CSPELL_TEST_EMPTY}file.txt'}                                         | ${'file.txt'}                                              | ${[]}
        ${'${env:CSPELL_TEST_UNSET}/file.txt'}                                        | ${'${env:CSPELL_TEST_UNSET}/file.txt'}                     | ${['CSPELL_TEST_UNSET']}
        ${'${env:CSPELL_TEST_UNSET}/${env:CSPELL_TEST_UNSET}'}                        | ${'${env:CSPELL_TEST_UNSET}/${env:CSPELL_TEST_UNSET}'}     | ${['CSPELL_TEST_UNSET']}
        ${'${env:constructor}/file.txt'}                                              | ${'${env:constructor}/file.txt'}                           | ${['constructor']}
        ${'${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_UNSET}/${env:CSPELL_TEST_OTHER}'} | ${'set/${env:CSPELL_TEST_UNSET}/${env:CSPELL_TEST_OTHER}'} | ${['CSPELL_TEST_UNSET', 'CSPELL_TEST_OTHER']}
    `('$filename', ({ filename, expectedFilename, notSet }) => {
        vi.stubEnv('CSPELL_TEST_SET', 'set');
        vi.stubEnv('CSPELL_TEST_EMPTY', '');
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        vi.stubEnv('CSPELL_TEST_OTHER', undefined);
        expect(patchFilename(filename)).toEqual({ filename: expectedFilename, notSet, noAccess: [] });
    });

    test('lists each variable under its reason', () => {
        vi.stubEnv('CSPELL_TEST_SET', 'set');
        vi.stubEnv('CSPELL_TEST_UNSET', undefined);
        const querySync = (descriptor: { variable: string }) => ({
            state: descriptor.variable === 'CSPELL_TEST_SET' ? 'prompt' : 'granted',
        });
        vi.stubGlobal('Deno', { permissions: { querySync } });
        expect(patchFilename('${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_UNSET}/file.txt')).toEqual({
            filename: '${env:CSPELL_TEST_SET}/${env:CSPELL_TEST_UNSET}/file.txt',
            notSet: ['CSPELL_TEST_UNSET'],
            noAccess: ['CSPELL_TEST_SET'],
        });
    });
});

function readConfig(filename: string): Config {
    const parsed = parse(fs.readFileSync(filename, 'utf8'));
    if (!parsed || typeof parsed !== 'object') throw new Error(`Unable to parse "${filename}"`);
    return parsed as unknown as Config;
}

const rootURL = new URL('/', import.meta.url);

function u(url: string) {
    return new URL(url, rootURL);
}

function uh(url: string) {
    return u(url).href;
}

function r(filename: string): string {
    return path.resolve(fileURLToPath(import.meta.url), filename);
}

// cspell:ignore unstub
