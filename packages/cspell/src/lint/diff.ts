import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import { patchCoordinates } from '@mattbusel/throng-review/coordinates';

import { applicationAssert } from '../util/errors.js';

interface Diff {
    readonly added: Map<string, Set<number>>;
    readonly fingerprint: string;
}

/** Read locations only. Paths in a patch never select additional files to open. */
export async function readDiff(file: string, root: string): Promise<Diff> {
    const diff = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
    const added = new Map<string, Set<number>>();
    const fingerprint = createHash('sha256').update(root).update('\0').update(diff).digest('hex');
    if (!diff.trim()) return { added, fingerprint };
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
        const target = path.slice(2);
        const filename = resolve(root, target);
        const local = relative(root, filename);
        applicationAssert(
            local && !isAbsolute(local) && local !== '..' && !local.startsWith('..' + sep),
            'Expected a patch path inside the CSpell root.',
        );
        applicationAssert(
            await lstat(filename).catch(() => undefined),
            'File in the patch not found under the CSpell root: "' + target + '". Use git diff --relative.',
        );
        const lines = added.get(filename) ?? new Set<number>();
        for (const row of patchCoordinates(patch)) {
            if (row.type === 'added') lines.add(row.newLine);
        }
        added.set(filename, lines);
    }
    return { added, fingerprint };
}
