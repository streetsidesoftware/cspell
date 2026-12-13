import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { calculateGlobRootForUrl } from './calculateGlobRootForUrl.js';

describe('calculateGlobRootForUrl', () => {
    test.each`
        config                                  | expected
        ${'/repo/cspell.json'}                  | ${'.'}
        ${'/repo/docs/cspell.json'}             | ${'.'}
        ${'/repo/.config/cspell.json'}          | ${'..'}
        ${'/repo/packages/.vscode/cspell.json'} | ${'..'}
    `('a config file at $config', ({ config, expected }) => {
        expect(calculateGlobRootForUrl(pathToFileURL(config))).toBe(expected);
    });
});
