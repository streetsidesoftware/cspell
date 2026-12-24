import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { createFolderLookup } from '../files/index.js';
import { calcFileConfigSearchStops, resolveStopFolders } from './configSearchStops.js';

const projectRoot = path.resolve('/project');

describe('resolveStopFolders', () => {
    test.each`
        folders          | expected
        ${undefined}     | ${undefined}
        ${[]}            | ${undefined}
        ${['.']}         | ${[dirUrl(process.cwd())]}
        ${['./']}        | ${[dirUrl(process.cwd())]}
        ${['..', 'src']} | ${[dirUrl(path.resolve('..')), dirUrl(path.resolve('src'))]}
    `('resolveStopFolders $folders', async ({ folders, expected }) => {
        expect(await resolveStopFolders(folders, createFolderLookup())).toEqual(expected);
    });

    test('resolveStopFolders spells a folder as on disk', async ({ skip }) => {
        skip(!existsSync('SRC'), 'the file system matches letter case');
        expect(await resolveStopFolders(['SRC'], createFolderLookup())).toEqual([dirUrl(path.resolve('src'))]);
    });

    test.each`
        folder
        ${'missing-folder'}
        ${'package.json'}
        ${'https://example.com/folder/'}
        ${'file://server/share/folder/'}
    `('resolveStopFolders $folder is not an existing folder', async ({ folder }) => {
        await expect(resolveStopFolders([folder], createFolderLookup())).rejects.toThrow(
            'Each --stop-config-search-at path must be an existing folder.',
        );
    });
});

describe('calcFileConfigSearchStops', () => {
    test.each`
        desc                                                  | folders                         | found    | expected
        ${'no stops for a config found by searching'}         | ${undefined}                    | ${true}  | ${undefined}
        ${'the stop folders for a config found by searching'} | ${['src']}                      | ${true}  | ${['src']}
        ${'the root for a config not found by searching'}     | ${undefined}                    | ${false} | ${['!.']}
        ${'a stop folder at the root replaces the root'}      | ${['.']}                        | ${false} | ${['.']}
        ${'a stop folder above the root replaces the root'}   | ${['..']}                       | ${false} | ${['..']}
        ${'a stop folder below the root keeps the root'}      | ${['packages']}                 | ${false} | ${['packages', '!.']}
        ${'a sibling folder is not a parent'}                 | ${['../proj']}                  | ${false} | ${['../proj', '!.']}
        ${'several stop folders'}                             | ${['packages/a', 'packages/b']} | ${false} | ${['packages/a', 'packages/b', '!.']}
    `('calcFileConfigSearchStops $desc', ({ folders, found, expected }) => {
        const stopFolders = folders?.map((folder: string) => dirUrl(path.resolve(projectRoot, folder)));
        const stops = calcFileConfigSearchStops(stopFolders, dirUrl(projectRoot), found);
        expect(stops?.map(toShortStop)).toEqual(expected);
    });
});

function dirUrl(folder: string): URL {
    return pathToFileURL(folder + path.sep);
}

/**
 * Write a stop relative to the project root, with `!` in front of an exclusive one.
 */
function toShortStop(stop: URL | { url: URL; exclusive?: boolean | undefined }): string {
    const url = stop instanceof URL ? stop : stop.url;
    const prefix = stop instanceof URL || !stop.exclusive ? '' : '!';
    const relative = path.relative(projectRoot, fileURLToPath(url));
    return prefix + (relative.split(path.sep).join('/') || '.');
}
