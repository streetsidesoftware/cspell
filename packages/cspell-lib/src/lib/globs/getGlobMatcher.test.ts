import * as path from 'node:path';

import type { GlobDef } from '@cspell/cspell-types';
import { describe, expect, test } from 'vitest';

import { toFileDirURL } from '../util/url.js';
import { getGlobMatcherForExcluding, getGlobMatcherForExcludingFilesOnly } from './getGlobMatcher.js';

const root = path.resolve('/project');

function r(...parts: string[]): string {
    return path.join(root, ...parts);
}

describe('getGlobMatcher', () => {
    test.each`
        glob                      | file                          | disabled | enabled
        ${'examples.ts'}          | ${r('a/examples.ts')}         | ${true}  | ${true}
        ${'examples.ts'}          | ${r('examples.ts')}           | ${true}  | ${true}
        ${'examples.ts'}          | ${r('a/examples.ts/b.ts')}    | ${true}  | ${false}
        ${'/src'}                 | ${r('src')}                   | ${true}  | ${true}
        ${'/src'}                 | ${r('src/a.ts')}              | ${true}  | ${false}
        ${'/src'}                 | ${r('a/src/b.ts')}            | ${false} | ${false}
        ${'lib/src'}              | ${r('lib/src')}               | ${true}  | ${true}
        ${'lib/src'}              | ${r('lib/src/a.ts')}          | ${true}  | ${false}
        ${'**/.git'}              | ${r('w/.git')}                | ${true}  | ${true}
        ${'**/.git'}              | ${r('w/.git/NOTE')}           | ${true}  | ${false}
        ${'/src/'}                | ${r('src')}                   | ${false} | ${false}
        ${'/src/'}                | ${r('src/a.ts')}              | ${true}  | ${true}
        ${'/src/'}                | ${r('src/a/b.ts')}            | ${true}  | ${true}
        ${'examples.ts/'}         | ${r('a/examples.ts')}         | ${false} | ${false}
        ${'examples.ts/'}         | ${r('a/examples.ts/b.ts')}    | ${true}  | ${true}
        ${'**/.git/'}             | ${r('w/.git')}                | ${false} | ${false}
        ${'**/.git/'}             | ${r('w/.git/NOTE')}           | ${true}  | ${true}
        ${'src/**'}               | ${r('src')}                   | ${true}  | ${false}
        ${'src/**'}               | ${r('src/a.ts')}              | ${true}  | ${true}
        ${'src/**'}               | ${r('src/a/b.ts')}            | ${true}  | ${true}
        ${'**/.git/**'}           | ${r('w/.git')}                | ${true}  | ${false}
        ${'**/.git/**'}           | ${r('w/.git/NOTE')}           | ${true}  | ${true}
        ${'!src/**'}              | ${r('src')}                   | ${false} | ${false}
        ${'*.md'}                 | ${r('a/b/c.md')}              | ${true}  | ${true}
        ${'*.json'}               | ${r('.vscode/settings.json')} | ${true}  | ${true}
        ${'.cspell.json'}         | ${r('a/.cspell.json')}        | ${true}  | ${true}
        ${'**'}                   | ${r('a/b.ts')}                | ${true}  | ${true}
        ${['*.md', '!README.md']} | ${r('README.md')}             | ${false} | ${false}
        ${['*.md', '!README.md']} | ${r('a.md')}                  | ${true}  | ${true}
        ${['/src', 'src/**']}     | ${r('src')}                   | ${true}  | ${true}
        ${['/src', 'src/**']}     | ${r('src/a.ts')}              | ${true}  | ${true}
    `('$glob $file disabled: $disabled, enabled: $enabled', ({ glob, file, disabled, enabled }) => {
        const globs = toGlobDefs(glob, root);
        expect(getGlobMatcherForExcluding(globs).match(file)).toBe(disabled);
        expect(getGlobMatcherForExcludingFilesOnly(globs).match(file)).toBe(enabled);
    });

    test.each`
        glob             | file                         | disabled | enabled
        ${'examples.ts'} | ${r('examples.ts')}          | ${false} | ${false}
        ${'examples.ts'} | ${r('examples.ts/sub/a.ts')} | ${false} | ${false}
        ${'examples.ts'} | ${r('sub/x/examples.ts')}    | ${true}  | ${true}
        ${'/a.ts'}       | ${r('a.ts')}                 | ${false} | ${false}
        ${'/a.ts'}       | ${r('sub/a.ts')}             | ${true}  | ${true}
        ${'**/a.ts'}     | ${r('a.ts')}                 | ${true}  | ${true}
    `(
        'globs are relative to their root $glob $file disabled: $disabled, enabled: $enabled',
        ({ glob, file, disabled, enabled }) => {
            // `examples.ts` is relative to its root, but `**/a.ts` matches the full path.
            const globs = toGlobDefs(glob, r('sub'));
            expect(getGlobMatcherForExcluding(globs).match(file)).toBe(disabled);
            expect(getGlobMatcherForExcludingFilesOnly(globs).match(file)).toBe(enabled);
        },
    );

    test.each`
        glob             | file          | disabled | enabled
        ${'${cwd}/src'}  | ${'src'}      | ${true}  | ${true}
        ${'${cwd}/src'}  | ${'src/a.ts'} | ${true}  | ${false}
        ${'${cwd}/src/'} | ${'src/a.ts'} | ${true}  | ${true}
    `('${cwd} $glob $file disabled: $disabled, enabled: $enabled', ({ glob, file, disabled, enabled }) => {
        const globs = toGlobDefs(glob, r('sub'));
        const filename = path.resolve(file);
        expect(getGlobMatcherForExcluding(globs).match(filename)).toBe(disabled);
        expect(getGlobMatcherForExcludingFilesOnly(globs).match(filename)).toBe(enabled);
    });

    test('a plain string glob is relative to the current directory', () => {
        expect(getGlobMatcherForExcludingFilesOnly('/src').match(path.resolve('src'))).toBe(true);
        expect(getGlobMatcherForExcludingFilesOnly('/src').match(path.resolve('src/a.ts'))).toBe(false);
        expect(getGlobMatcherForExcludingFilesOnly('/src/').match(path.resolve('src/a.ts'))).toBe(true);
    });

    test.each`
        glob                | file                   | expected
        ${'${root}/src/**'} | ${r('other/src/a.ts')} | ${true}
        ${'${root}/src/**'} | ${r('sub/src/a.ts')}   | ${false}
        ${'${cwd}/src/**'}  | ${r('other/src/a.ts')} | ${false}
    `('${root} is the given root $glob $file', ({ glob, file, expected }) => {
        const globs = toGlobDefs(glob, r('sub'));
        const rootUrl = toFileDirURL(r('other'));
        expect(getGlobMatcherForExcluding(globs, rootUrl).match(file)).toBe(expected);
        expect(getGlobMatcherForExcludingFilesOnly(globs, rootUrl).match(file)).toBe(expected);
    });

    test('${root} is the current directory without a root', () => {
        const globs = toGlobDefs('${root}/src/', r('sub'));
        expect(getGlobMatcherForExcluding(globs).match(path.resolve('src/a.ts'))).toBe(true);
        expect(getGlobMatcherForExcluding(globs).match(r('sub/src/a.ts'))).toBe(false);
    });

    test('a glob without a root is relative to the given root', () => {
        const rootUrl = toFileDirURL(r('other'));
        expect(getGlobMatcherForExcluding('/src/', rootUrl).match(r('other/src/a.ts'))).toBe(true);
        expect(getGlobMatcherForExcluding('/src/', rootUrl).match(path.resolve('src/a.ts'))).toBe(false);
    });

    test('a glob with a root keeps it', () => {
        const globs = toGlobDefs('/src/', r('sub'));
        const rootUrl = toFileDirURL(r('other'));
        expect(getGlobMatcherForExcluding(globs, rootUrl).match(r('sub/src/a.ts'))).toBe(true);
        expect(getGlobMatcherForExcluding(globs, rootUrl).match(r('other/src/a.ts'))).toBe(false);
    });

    test('matchers are cached per root', () => {
        const globs = toGlobDefs('${root}/src/', r('sub'));
        const m = getGlobMatcherForExcluding(globs, toFileDirURL(r('other')));
        expect(getGlobMatcherForExcluding(globs, toFileDirURL(r('other')))).toBe(m);
        expect(getGlobMatcherForExcluding(globs, toFileDirURL(r('sub')))).not.toBe(m);
        expect(getGlobMatcherForExcluding(globs)).not.toBe(m);
    });

    test('matchers are cached', () => {
        const globs = toGlobDefs(['/src', '*.md'], root);
        expect(getGlobMatcherForExcludingFilesOnly(globs)).toBe(getGlobMatcherForExcludingFilesOnly(globs));
        expect(getGlobMatcherForExcludingFilesOnly('/src')).toBe(getGlobMatcherForExcludingFilesOnly('/src'));
        expect(getGlobMatcherForExcludingFilesOnly(globs)).not.toBe(getGlobMatcherForExcluding(globs));
    });
});

function toGlobDefs(glob: string | string[], root: string): GlobDef[] {
    const globs = Array.isArray(glob) ? glob : [glob];
    return globs.map((glob) => ({ glob, root }));
}
