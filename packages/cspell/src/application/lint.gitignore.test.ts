import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findRepoRoot } from 'cspell-gitignore';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import type { LinterCliOptions } from '../options.js';
import { InMemoryReporter } from '../reporters/index.js';
import { createTempFolder } from '../test/test.helper.js';
import { lint } from './application.js';

vi.mock('cspell-gitignore', async (importOriginal) => {
    const gitignore = await importOriginal<typeof import('cspell-gitignore')>();
    return { ...gitignore, findRepoRoot: vi.fn(gitignore.findRepoRoot) };
});

const cloneFiles = [
    'outer/cache/clone/ignored-by-clone.md',
    'outer/cache/clone/ignored-by-outer.md',
    'outer/cache/clone/ok.md',
];
const plainFiles = [
    'plain-parent/plain/ignored-by-parent.md',
    'plain-parent/plain/ignored-by-plain.md',
    'plain-parent/plain/ok.md',
];

// The tests run in the package folder, so each root is specified from another folder.
describe('the default .gitignore root follows the root', () => {
    let tmp = '';

    beforeAll(async () => {
        tmp = await createTempFolder(import.meta.url);
        // `outer` and `outer/cache/clone` are repositories, and `outer` ignores `cache/`.
        await fsp.mkdir(path.join(tmp, 'outer/.git'), { recursive: true });
        await fsp.mkdir(path.join(tmp, 'outer/cache/clone/.git'), { recursive: true });
        await write('outer/.gitignore', 'cache/\nignored-by-outer.md\n');
        await write('outer/cache/clone/.gitignore', 'ignored-by-clone.md\n');
        await write('plain-parent/.gitignore', 'ignored-by-parent.md\n');
        await write('plain-parent/plain/.gitignore', 'ignored-by-plain.md\n');
        for (const file of ['outer/ok.md', ...cloneFiles, ...plainFiles]) {
            // Every file has the same unknown word, so the issues show which files were checked.
            await write(file, 'zqxword\n');
        }
        await write('cspell.json', '{"version": "0.2"}\n');
        await write('explicit.cspell.json', '{"version": "0.2", "ignorePaths": ["**/ignored-by-outer.md"]}\n');
    });

    afterAll(async () => {
        await fsp.rm(tmp, { recursive: true, force: true });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    async function write(file: string, content: string) {
        const filePath = path.join(tmp, file);
        await fsp.mkdir(path.dirname(filePath), { recursive: true });
        await fsp.writeFile(filePath, content);
    }

    async function checkedFiles(options: LinterCliOptions, fileGlobs: string[] = ['**/*.md']): Promise<string[]> {
        const reporter = new InMemoryReporter();
        const config = path.join(tmp, 'cspell.json');
        await lint(fileGlobs, { config, gitignore: true, ...options }, reporter);
        const files = reporter.issues.map((i) => toPosix(path.relative(tmp, fileURLToPath(i.uri || ''))));
        return [...new Set(files)].sort();
    }

    test('a repository in a folder the outer repository ignores', async () => {
        const root = path.join(tmp, 'outer/cache/clone');
        expect(await checkedFiles({ root })).toEqual([
            'outer/cache/clone/ignored-by-outer.md',
            'outer/cache/clone/ok.md',
        ]);
    });

    test('a repository in a folder the outer repository ignores, specified with CSPELL_ROOT', async () => {
        vi.stubEnv('CSPELL_ROOT', path.join(tmp, 'outer/cache/clone'));
        expect(await checkedFiles({})).toEqual(['outer/cache/clone/ignored-by-outer.md', 'outer/cache/clone/ok.md']);
    });

    test('an empty gitignoreRoot entry is ignored, so the default applies', async () => {
        const root = path.join(tmp, 'outer/cache/clone');
        expect(await checkedFiles({ root, gitignoreRoot: [''] })).toEqual([
            'outer/cache/clone/ignored-by-outer.md',
            'outer/cache/clone/ok.md',
        ]);
    });

    test("a repository below the root, in a folder the root's repository ignores, is skipped", async () => {
        expect(await checkedFiles({ root: path.join(tmp, 'outer') })).toEqual(['outer/ok.md']);
    });

    test('a root outside any repository', async () => {
        // The tests run inside cspell's own repository, so every folder in `temp/` is in a repository.
        // Stand in for a folder outside any repository.
        vi.mocked(findRepoRoot).mockImplementationOnce(async () => undefined);
        expect(await checkedFiles({ root: path.join(tmp, 'plain-parent/plain') })).toEqual([
            'plain-parent/plain/ignored-by-parent.md',
            'plain-parent/plain/ok.md',
        ]);
    });

    function explicitOptions(): LinterCliOptions {
        return {
            root: path.join(tmp, 'outer/cache/clone'),
            config: path.join(tmp, 'explicit.cspell.json'),
        };
    }
    const expectedExplicitFiles = ['outer/cache/clone/ignored-by-clone.md', 'outer/cache/clone/ok.md'];

    test('explicit files ignore .gitignore but respect ignorePaths', async () => {
        const files = cloneFiles.map((file) => path.join(tmp, file));
        expect(await checkedFiles({ ...explicitOptions(), files }, [])).toEqual(expectedExplicitFiles);
    });

    test('files in a file list ignore .gitignore but respect ignorePaths', async () => {
        await write('file-list.txt', cloneFiles.map((file) => path.join(tmp, file)).join('\n'));
        const fileList = [path.join(tmp, 'file-list.txt')];
        expect(await checkedFiles({ ...explicitOptions(), fileList }, [])).toEqual(expectedExplicitFiles);
    });
});

function toPosix(p: string): string {
    return p.split(path.sep).join('/');
}

// cspell:ignore unstub zqxword
