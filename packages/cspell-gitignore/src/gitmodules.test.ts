import { createVirtualFS } from 'cspell-io';
import { describe, expect, test } from 'vitest';

import { parseSubmodulePaths, readSubmoduleFolders } from './gitmodules.js';

describe('gitmodules', () => {
    test.each`
        content                                                           | expected
        ${''}                                                             | ${[]}
        ${'[submodule "a"]\n\tpath = vendor/a\n\turl = ../a.git\n'}       | ${['vendor/a']}
        ${'[submodule "a"]\r\n\tpath = vendor/a\r\n'}                     | ${['vendor/a']}
        ${'[submodule "a"]\n\tpath = "vendor/a#1"\n'}                     | ${['vendor/a#1']}
        ${'[submodule "a"]\n\tpath = a\n[submodule "b"]\n\tpath = b/c\n'} | ${['a', 'b/c']}
        ${'[other]\n\tpath = a\n[submodule "b"]\n\tpath = b\n'}           | ${['b']}
        ${'  [Submodule "a"]\n\tpath = a\n'}                              | ${['a']}
        ${'[submodule\t"a"]\n\tpath = a\n'}                               | ${['a']}
        ${'[submodule.a]\n\tpath = a\n'}                                  | ${['a']}
        ${'# path = a\n[submodule "b"]\n\turl = b\n'}                     | ${[]}
    `('parseSubmodulePaths $content', ({ content, expected }) => {
        expect(parseSubmodulePaths(content)).toEqual(expected);
    });

    test('readSubmoduleFolders from UTF-16 with a byte order mark', async () => {
        const vfs = createVirtualFS().fs;
        const root = new URL('cspell-vfs:///repo/');
        const content = Buffer.from('\uFEFF[submodule "a"]\n\tpath = vendor/a\n', 'utf16le');
        await vfs.writeFile({ url: new URL('.gitmodules', root), content });
        expect([...(await readSubmoduleFolders(root, vfs))]).toEqual(['cspell-vfs:///repo/vendor/a/']);
    });

    test('readSubmoduleFolders without .gitmodules', async () => {
        const folders = await readSubmoduleFolders(new URL('not-found/', import.meta.url));
        expect([...folders]).toEqual([]);
    });
});
