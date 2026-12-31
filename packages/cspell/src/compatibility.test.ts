import { readFile } from 'node:fs/promises';

import { minVersion } from 'semver';
import { describe, expect, test } from 'vitest';

describe('compatibility.json', () => {
    test('matches package.json', async () => {
        const { engines, compatibility } = await readJson('../package.json');
        const expected = Object.fromEntries(
            Object.entries<string>({ ...engines, ...compatibility }).map(([name, range]) => [
                name,
                { range, minimum: minVersion(range)?.version },
            ]),
        );

        expect(await readJson('../compatibility.json'), 'Run `pnpm run build` to update it').toEqual(expected);
    });
});

async function readJson(path: string) {
    return JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
}
