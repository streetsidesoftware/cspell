import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { patchCoordinates } from '@mattbusel/throng-review/coordinates';

import { applicationAssert } from '../util/errors.js';

/** Read locations only. Paths in a patch never select additional files to open. */
export async function readDiff(file: string, root: string): Promise<Map<string, Set<number>>> {
    const diff = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
    const added = new Map<string, Set<number>>();
    if (!diff.trim()) return added;
    applicationAssert(diff.startsWith('diff --git '), 'Expected a patch from git diff for --diff.');

    for (const patch of diff.split(/\n(?=diff --git )/)) {
        const hunk = patch.indexOf('\n@@ ');
        if (hunk < 0) continue; // Binary file, mode change, or rename without edits.
        const path = /^\+\+\+ (.+)$/m.exec(patch.slice(0, hunk))?.[1].replace(/\t$/, '');
        if (path === '/dev/null') continue;
        applicationAssert(
            path && path.startsWith('b/'),
            'Expected a b/ path. Use git -c core.quotePath=false diff --default-prefix.',
        );
        const filename = resolve(root, path.slice(2));
        const lines = added.get(filename) ?? new Set<number>();
        for (const row of patchCoordinates(patch)) {
            if (row.type === 'added') lines.add(row.newLine);
        }
        added.set(filename, lines);
    }
    return added;
}
