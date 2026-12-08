import { promises as fsp } from 'node:fs';
import * as path from 'node:path';

import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import { listDictionaries } from './listDictionaries.js';

describe('listDictionaries', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('a substituted path keeps its raw path when it is remote', async () => {
        const tempDir = await createTempFolder(import.meta.url);
        const config = path.join(tempDir, 'cspell.json');
        await fsp.writeFile(path.join(tempDir, 'words.txt'), 'word\n');
        await fsp.writeFile(
            config,
            JSON.stringify({
                dictionaryDefinitions: [
                    { name: 'local', path: '${env:CSPELL_TEST_DIR}/words.txt' },
                    { name: 'remote', path: '${env:CSPELL_TEST_URL}/words.txt' },
                ],
            }),
        );
        vi.stubEnv('CSPELL_TEST_DIR', tempDir);
        vi.stubEnv('CSPELL_TEST_URL', 'https://secret.example/dicts');

        const result = await listDictionaries({ config, defaultConfiguration: false });

        expect(result.map(({ name, path, rawPath }) => ({ name, path, rawPath }))).toEqual([
            { name: 'local', path: path.join(tempDir, 'words.txt'), rawPath: undefined },
            {
                name: 'remote',
                path: 'https://secret.example/dicts/words.txt',
                rawPath: '${env:CSPELL_TEST_URL}/words.txt',
            },
        ]);
    });
});

// cspell:ignore unstub
