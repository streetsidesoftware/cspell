import { promises as fs } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { describe, expect, test } from 'vitest';

import { makePathToFile, pathToSample, pathToTemp } from '../test/test.helper.js';
import { getStat, getStatSync, readFileText } from './file.js';

describe('file', () => {
    test('readFileText', async () => {
        const content = await fs.readFile(new URL(import.meta.url), 'utf8');
        const text = await readFileText(import.meta.url);
        expect(text).toBe(content);
    });

    test('readFileText compressed', async () => {
        const file = pathToSample('cities.txt.gz');
        expect(await readFileText(file)).toContain('San Francisco\n');
    });

    test.each`
        content
        ${'aGVsbG8='}
        ${gzipSync('aGVsbG8=')}
        ${gzipSync('hello').toString('base64')}
    `('readFileText in base64: $content', async ({ content }) => {
        const file = pathToTemp('base64.txt');
        await makePathToFile(file);
        await fs.writeFile(file, content);
        expect(await readFileText(file, 'base64')).toBe('hello');
    });

    test('getStat', async () => {
        const stat = await getStat(import.meta.url);
        expect(stat).toEqual(expect.objectContaining({ size: expect.any(Number) }));
    });

    test('getStat with error', async () => {
        const stat = await getStat(import.meta.url + '/not-found');
        expect(stat).toEqual(expect.any(Error));
    });

    test('getStatSync', () => {
        const stat = getStatSync(import.meta.url);
        expect(stat).toEqual(expect.objectContaining({ size: expect.any(Number) }));
    });

    test('getStatSync with error', () => {
        const stat = getStatSync(import.meta.url + '/not-found');
        expect(stat).toEqual(expect.any(Error));
    });
});
