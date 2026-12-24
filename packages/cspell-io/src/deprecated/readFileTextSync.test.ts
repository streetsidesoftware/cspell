import { promises as fs } from 'node:fs';
import { gunzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import { pathToSample } from '../test/test.helper.js';
import { readFileTextSync } from './readFileTextSync.js';

describe('readFileTextSync', () => {
    test('a file', async () => {
        const content = await fs.readFile(new URL(import.meta.url), 'utf8');
        expect(readFileTextSync(import.meta.url)).toBe(content);
    });

    test('a compressed file', async () => {
        const file = pathToSample('cities.txt.gz');
        const bytes = await fs.readFile(file);
        expect(readFileTextSync(file)).toBe(gunzipSync(bytes).toString('utf8'));
        expect(readFileTextSync(file, 'base64')).toBe(bytes.toString('base64'));
    });
});
