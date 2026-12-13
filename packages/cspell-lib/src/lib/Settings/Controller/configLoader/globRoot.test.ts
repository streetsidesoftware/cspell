import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { calculateRelativeGlobRoot, formatGlobRoot } from './globRoot.js';

describe('calculateRelativeGlobRoot', () => {
    test.each`
        config                                  | expected
        ${'/repo/cspell.json'}                  | ${'.'}
        ${'/repo/docs/cspell.json'}             | ${'.'}
        ${'/repo/.config/cspell.json'}          | ${'..'}
        ${'/repo/packages/.vscode/cspell.json'} | ${'..'}
    `('a config file at $config', ({ config, expected }) => {
        expect(calculateRelativeGlobRoot(pathToFileURL(config))).toBe(expected);
    });
});

describe('formatGlobRoot', () => {
    test.each`
        folder                                       | expected
        ${pathToFileURL('/repo/docs/')}              | ${path.resolve('/repo/docs')}
        ${pathToFileURL('/repo/docs')}               | ${path.resolve('/repo/docs')}
        ${new URL('https://example.com/repo/docs')}  | ${'https://example.com/repo/docs/'}
        ${new URL('https://example.com/repo/docs/')} | ${'https://example.com/repo/docs/'}
    `('$folder', ({ folder, expected }) => {
        expect(formatGlobRoot(folder)).toBe(expected);
    });
});
