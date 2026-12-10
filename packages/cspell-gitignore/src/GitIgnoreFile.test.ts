import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GlobMatcher } from 'cspell-glob';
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

describe('GitIgnoreHierarchy precedence', () => {
    const root = 'file:///repo/';
    const hierarchy = (files: Record<string, string>) =>
        new GitIgnoreHierarchy(
            Object.entries(files).map(([dir, content]) =>
                GitIgnoreFile.parseGitignore(content, new URL(dir + '.gitignore', root)),
            ),
        );

    test.each`
        rootRules               | nestedRules    | file               | expected | comment
        ${'foo'}                | ${'!foo'}      | ${'bar/foo'}       | ${false} | ${'child negation re-includes a file ignored by the parent'}
        ${'foo'}                | ${''}          | ${'bar/foo'}       | ${true}  | ${'parent ignore applies without a child rule'}
        ${'foo'}                | ${'!foo'}      | ${'foo'}           | ${true}  | ${'child rules do not apply outside the child folder'}
        ${'foo'}                | ${'!foo'}      | ${'bar/baz/foo'}   | ${false} | ${'child negation applies in sub folders'}
        ${'foo'}                | ${'!foo\nfoo'} | ${'bar/foo'}       | ${true}  | ${'last matching rule in the child file wins'}
        ${'bar'}                | ${'!foo'}      | ${'bar/foo'}       | ${true}  | ${'cannot re-include a file in an ignored folder'}
        ${'bar/'}               | ${'!foo'}      | ${'bar/foo'}       | ${true}  | ${'cannot re-include a file in an ignored folder (dir-only rule)'}
        ${'/*'}                 | ${'!foo'}      | ${'bar/foo'}       | ${true}  | ${'cannot re-include a file under a folder ignored by /*'}
        ${'/*\n!/bar'}          | ${'!foo'}      | ${'bar/foo'}       | ${false} | ${'a folder re-included by the parent can be re-included from'}
        ${'*.log'}              | ${'!keep.log'} | ${'bar/keep.log'}  | ${false} | ${'child negation of a glob'}
        ${'*.log'}              | ${'!keep.log'} | ${'bar/other.log'} | ${true}  | ${'child negation only for the named file'}
        ${'bar\n!bar/**'}       | ${''}          | ${'bar/foo.txt'}   | ${true}  | ${'!bar/** does not re-include a folder ignored by bar'}
        ${'bar/**\n!bar/keep/'} | ${''}          | ${'bar/keep/x'}    | ${true}  | ${'a dir-only negation does not re-include a file'}
        ${'foo'}                | ${'!**/foo'}   | ${'x/foo'}         | ${true}  | ${'child rules do not apply outside the child folder (**/)'}
        ${'bar/\n!bar/x'}       | ${''}          | ${'bar/x'}         | ${true}  | ${'cannot re-include a file in an ignored folder (negated file)'}
        ${'*'}                  | ${'!**'}       | ${'bar/foo'}       | ${true}  | ${'a child .gitignore does not decide its own containing folder'}
    `('$comment: $file', ({ rootRules, nestedRules, file, expected }) => {
        const h = hierarchy({ '': rootRules, 'bar/': nestedRules });
        expect(h.isIgnored(new URL(file, root))).toBe(expected);
        const r = h.isIgnoredEx(new URL(file, root));
        expect(r?.matched).toBe(expected ? true : undefined);
    });

    test('isIgnoredEx reports the positive rule when a negated file rule is also present', () => {
        const h = hierarchy({ '': 'bar/\n!bar/x' });
        const r = h.isIgnoredEx(new URL('bar/x', root));
        expect(h.isIgnored(new URL('bar/x', root))).toBe(true);
        expect(r?.matched).toBe(true);
        expect(r?.glob).toBe('bar/');
        expect(r?.line).toBe(1);
    });

    test('a nested .gitignore can re-include a file under a folder matched by dir/**', () => {
        const h = hierarchy({ '': 'sub/**', 'sub/': '!keep.txt' });
        expect(h.isIgnored(new URL('sub/keep.txt', root))).toBe(false);
        expect(h.isIgnored(new URL('sub/', root))).toBe(false);
    });

    // Expected values verified with `git add -n` / `git check-ignore` in a scratch repo.
    test.each`
        files                                    | file                      | expected | comment
        ${{ '': 'sub/**' }}                      | ${'sub/deep/'}            | ${true}  | ${'dir/** ignores a descendant folder'}
        ${{ '': 'sub/**' }}                      | ${'sub/deep/x'}           | ${true}  | ${'dir/** ignores a file in a descendant folder'}
        ${{ '': 'sub/**', 'sub/deep/': '!x' }}   | ${'sub/deep/x'}           | ${true}  | ${'a deeper negation cannot re-include a file in a folder ignored by dir/**'}
        ${{ '': 'sub/**', 'sub/': '!keep.txt' }} | ${'sub/keep.txt'}         | ${false} | ${'a file directly in the dir/** folder can be re-included'}
        ${{ '': '*.log', 'bar/': '!keep' }}      | ${'bar/keep/error.log'}   | ${true}  | ${'a negated folder name does not re-include files that match another rule'}
        ${{ '': 'foo\n!foo/' }}                  | ${'foo/file.txt'}         | ${false} | ${'a re-included folder does not ignore its files'}
        ${{ '': 'sub/**\n!sub/**' }}             | ${'sub/'}                 | ${false} | ${'sub/** then !sub/** does not ignore the folder'}
        ${{ '': 'sub/**\n!sub/**' }}             | ${'sub/deep/'}            | ${false} | ${'!sub/** re-includes a descendant folder'}
        ${{ '': 'sub/**\n!sub/**' }}             | ${'sub/deep/x'}           | ${false} | ${'!sub/** re-includes a file in a descendant folder'}
        ${{ '': '*\n!sub/**' }}                  | ${'sub/'}                 | ${true}  | ${'!sub/** does not re-include the folder ignored by *'}
        ${{ '': '*\n!sub/**' }}                  | ${'sub/deep/'}            | ${true}  | ${'!sub/** does not re-include a descendant of a folder ignored by *'}
        ${{ '': '*\n!sub/**' }}                  | ${'sub/deep/x'}           | ${true}  | ${'!sub/** does not re-include a file under a folder ignored by *'}
        ${{ '': 'a/b/**' }}                      | ${'a/'}                   | ${false} | ${'a/b/** does not ignore the parent of its base'}
        ${{ '': 'lib/\n!src/lib' }}              | ${'src/lib/utils/foo.ts'} | ${false} | ${'dir/ does not ignore the folders below a re-included dir'}
        ${{ '': 'a/b/**' }}                      | ${'a/b/'}                 | ${false} | ${'a/b/** does not ignore its base folder'}
        ${{ '': 'a/b/**' }}                      | ${'a/b/c/'}               | ${true}  | ${'a/b/** ignores a folder in its base'}
        ${{ '': 'a/b/**' }}                      | ${'a/b/c/x'}              | ${true}  | ${'a/b/** ignores a file in a folder in its base'}
    `('git compatibility: $comment: $file', ({ files, file, expected }) => {
        const h = hierarchy(files);
        expect(h.isIgnored(new URL(file, root))).toBe(expected);
    });

    test('a standalone file decides the entry itself, ancestors are checked by the caller', () => {
        const gif = GitIgnoreFile.parseGitignore('foo', new URL('.gitignore', root));
        expect(gif.findDecision(new URL('foo/', root), true)?.ignored).toBe(true);
        expect(gif.findDecision(new URL('foo/bar.txt', root))).toBeUndefined();
    });

    test('three level chain: the deepest rule decides', () => {
        const h = new GitIgnoreHierarchy(
            ['', 'a/', 'a/b/'].map((dir) =>
                GitIgnoreFile.parseGitignore(
                    { '': 'foo', 'a/': '!foo', 'a/b/': 'foo' }[dir] || '',
                    new URL(dir + '.gitignore', root),
                ),
            ),
        );
        expect(h.isIgnored(new URL('a/b/foo', root))).toBe(true);
        expect(h.isIgnoredEx(new URL('a/b/foo', root))?.matched).toBe(true);
        expect(h.isIgnored(new URL('a/foo', root))).toBe(false);
        expect(h.isIgnored(new URL('foo', root))).toBe(true);
    });
});
