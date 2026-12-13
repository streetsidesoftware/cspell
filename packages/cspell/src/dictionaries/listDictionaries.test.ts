import { promises as fsp } from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import { listDictionaries } from './listDictionaries.js';

describe('listDictionaries', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('a substituted path is shown by its local path or its URL without a user name', async () => {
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
        vi.stubEnv('CSPELL_TEST_URL', 'https://user:secret-token@example.com/dicts');

        const result = await listDictionaries({ config, defaultConfiguration: false });

        expect(result.map(({ name, path, displayPath }) => ({ name, path, displayPath }))).toEqual([
            {
                name: 'local',
                path: path.join(tempDir, 'words.txt'),
                displayPath: pathToFileURL(path.join(tempDir, 'words.txt')),
            },
            {
                name: 'remote',
                path: 'https://user:secret-token@example.com/dicts/words.txt',
                displayPath: new URL('https://example.com/dicts/words.txt'),
            },
        ]);
    });
});

// cspell:ignore unstub
