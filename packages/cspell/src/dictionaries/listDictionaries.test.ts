import { promises as fsp } from 'node:fs';
import * as path from 'node:path';

import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import { listDictionaries } from './listDictionaries.js';

describe('listDictionaries', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('a substituted path is shown as written unless it names a local file that exists', async () => {
        const tempDir = await createTempFolder(import.meta.url);
        const config = path.join(tempDir, 'cspell.json');
        await fsp.writeFile(path.join(tempDir, 'words.txt'), 'word\n');
        await fsp.writeFile(
            config,
            JSON.stringify({
                dictionaryDefinitions: [
                    { name: 'found', path: '${env:CSPELL_TEST_DIR}/words.txt' },
                    { name: 'missing', path: '${env:CSPELL_TEST_DIR}/missing.txt' },
                ],
            }),
        );
        vi.stubEnv('CSPELL_TEST_DIR', tempDir);

        const result = await listDictionaries({ config, defaultConfiguration: false });

        expect(result.map(({ name, path }) => ({ name, path }))).toEqual([
            { name: 'found', path: path.join(tempDir, 'words.txt') },
            { name: 'missing', path: '${env:CSPELL_TEST_DIR}/missing.txt' },
        ]);
    });
});

// cspell:ignore unstub
