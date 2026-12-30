import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GlobMatcher } from 'cspell-glob';
import { createVirtualFS } from 'cspell-io';
import { describe, expect, test } from 'vitest';

import { __testing__, GitIgnoreFile, GitIgnoreHierarchy, loadGitIgnore } from './GitIgnoreFile.js';

const { mustBeHierarchical } = __testing__;

const urlRepoRoot = new URL('../../..', import.meta.url);
const __dirname = fileURLToPath(new URL('./', import.meta.url));
const pathPackage = path.resolve(__dirname, '..');
const pathRepo = path.join(path.resolve(pathPackage, '../..'), './');
const gitIgnoreFile = path.resolve(pathRepo, '.gitignore');

const oc = (obj: unknown) => expect.objectContaining(obj);

describe('GitIgnoreFile', () => {
    test('GitIgnoreFile', () => {
        const gif = sampleGitIgnoreFile();
        expect(gif).toBeInstanceOf(GitIgnoreFile);
    });

    test.each`
        file                                             | expected
        ${__filename}                                    | ${true}
        ${path.join(__dirname, 'file.ts')}               | ${false}
        ${path.join(__dirname, '../file.test.ts')}       | ${false}
        ${path.join(__dirname, '/src/file.test.ts')}     | ${true}
        ${path.join(__dirname, 'hello.py')}              | ${false}
        ${path.join(__dirname, 'hello#')}                | ${true}
        ${path.join(__dirname, '#tag')}                  | ${false}
        ${path.join(__dirname, 'src/hidden#/source.py')} | ${true}
        ${'stdin:text.txt'}                              | ${false}
    `('isIgnored $file', ({ file, expected }) => {
        const gif = sampleGitIgnoreFile();
        expect(gif.isIgnored(file)).toBe(expected);
        const gifWin = sampleGitIgnoreFileWin();
        expect(gifWin.isIgnored(file)).toBe(expected);
    });

    test.each`
        dir            | expected
        ${__dirname}   | ${undefined}
        ${'stdin:'}    | ${undefined}
        ${'stdin:/'}   | ${undefined}
        ${urlRepoRoot} | ${new URL('.gitignore', urlRepoRoot).href}
        ${pathRepo}    | ${new URL('.gitignore', urlRepoRoot).href}
    `('loadGitIgnoreFile', async ({ dir, expected }) => {
        const gif = await loadGitIgnore(dir);
        expect(gif?.gitignore?.toString()).toEqual(expected);
    });

    test('loadGitignore from UTF-16 with a byte order mark', async () => {
        const vfs = createVirtualFS().fs;
        const url = new URL('cspell-vfs:///repo/.gitignore');
        await vfs.writeFile({ url, content: Buffer.from('\uFEFF*.log\n', 'utf16le') });
        const file = await GitIgnoreFile.loadGitignore(url, vfs);
        expect(file.matcher.patterns.map((p) => p.glob)).toContain('**/*.log');
    });

    test('loadGitIgnoreFile .gitignore', async () => {
        const gif = await loadGitIgnore(path.join(__dirname, '../../..'));
        expect(gif?.isIgnored(require.resolve('vitest'))).toBe(true);
    });

    test.each`
        patterns                        | filename          | expected
        ${['!keep.txt', '*.txt']}       | ${'keep.txt'}     | ${true}
        ${['*.txt', '!a.txt', 'a.txt']} | ${'a.txt'}        | ${true}
        ${['tmp/*', '!tmp/.gitkeep']}   | ${'tmp/.gitkeep'} | ${false}
        ${['tmp/*', '!tmp/.gitkeep']}   | ${'tmp/a.txt'}    | ${true}
    `('honors rule order in a parsed .gitignore: $patterns, $filename', ({ patterns, filename, expected }) => {
        const content = `# Ordered ignore rules\n\n${patterns.join('\n')}\n`;
        const gif = GitIgnoreFile.parseGitignore(content, path.join(__dirname, '.gitignore'));

        expect(gif.isIgnored(path.join(__dirname, filename))).toBe(expected);
    });

    test('getGlobs', () => {
        const gif = sampleGitIgnoreFile();
        expect(gif.getGlobs(__dirname).sort()).toEqual([
            '**/*#',
            '**/*#/**',
            '**/*.test.*',
            '**/*.test.*/**',
            '**/node_modules',
            '**/node_modules/**',
            'coverage/**',
            'temp',
            'temp/**',
        ]);
    });
});

describe('GitIgnoreHierarchy', () => {
    test.each`
        file                              | expected
        ${rel(__filename)}                | ${true}
        ${rel(p('GitIgnoreFiles.ts'))}    | ${false}
        ${rel(require.resolve('vitest'))} | ${true}
        ${rel(p('package-lock.json'))}    | ${false}
    `('GitIgnoreHierarchy $file', async ({ file, expected }) => {
        file = p(file);
        // cspell:ignore gifs
        const gifs = [];
        const gi = await loadGitIgnore(path.join(__dirname, '../../..'));
        if (gi) gifs.push(gi);
        gifs.push(sampleGitIgnoreFile());
        const gih = new GitIgnoreHierarchy(gifs);
        expect(gih.isIgnored(file)).toBe(expected);
    });

    test('mustBeHierarchical throws', () => {
        expect(() =>
            mustBeHierarchical([
                new GitIgnoreFile(new GlobMatcher('', __dirname), ''),
                new GitIgnoreFile(new GlobMatcher('', path.join(__dirname, '..')), ''),
            ]),
        ).toThrow('Hierarchy violation - files are not nested');
    });

    test.each`
        file                              | expected
        ${rel(__filename)}                | ${{ matched: true, gitIgnoreFile: p('./.gitignore'), line: 5, glob: '*.test.*', root: __dirname }}
        ${rp('GitIgnoreFiles.ts')}        | ${undefined}
        ${rel(require.resolve('vitest'))} | ${oc({ matched: true, gitIgnoreFile, glob: 'node_modules/', root: pathRepo })}
        ${rp('package-lock.json')}        | ${undefined}
    `('ignoreEx $file', async ({ file, expected }) => {
        file = p(file);
        // cspell:ignore gifs
        const gifs = [];
        const gi = await loadGitIgnore(path.join(__dirname, '../../..'));
        if (gi) gifs.push(gi);
        gifs.push(sampleGitIgnoreFile());
        const gih = new GitIgnoreHierarchy(gifs);
        expect(gih.isIgnoredEx(file)).toEqual(expected);
    });

    test('getGlobs', async () => {
        const gifs = [];
        const gi = await loadGitIgnore(path.join(__dirname, '../../..'));
        if (gi) gifs.push(gi);
        gifs.push(sampleGitIgnoreFile());
        const gih = new GitIgnoreHierarchy(gifs);
        expect(gih.getGlobs(__dirname).sort()).toEqual(
            expect.arrayContaining(['**/*.cpuprofile', '**/*.cpuprofile/**', '**/*.test.*', '**/*.test.*/**']),
        );
    });

    function rel(filename: string): string {
        return path.relative(__dirname, filename);
    }

    function rp(...filename: string[]): string {
        return rel(p(...filename));
    }

    function p(...filename: string[]): string {
        return path.resolve(__dirname, ...filename);
    }
});

const sampleGitIgnore = `
# Node

node_modules
*.test.*

/temp
/coverage/**

*#
`;

function sampleGitIgnoreFile(): GitIgnoreFile {
    return GitIgnoreFile.parseGitignore(sampleGitIgnore, path.join(__dirname, '.gitignore'));
}

function sampleGitIgnoreFileWin(): GitIgnoreFile {
    return GitIgnoreFile.parseGitignore(sampleGitIgnore.replace(/\r?\n/, '\r\n'), path.join(__dirname, '.gitignore'));
}

// function oc<T>(v: Partial<T>): T {
//     return expect.objectContaining(v);
// }
