import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { ownGlobRootValue } from './ownGlobRoot.js';

describe('ownGlobRootValue', () => {
    test.each`
        config                                  | expected
        ${'/repo/cspell.json'}                  | ${'.'}
        ${'/repo/docs/cspell.json'}             | ${'.'}
        ${'/repo/.config/cspell.json'}          | ${'..'}
        ${'/repo/packages/.vscode/cspell.json'} | ${'..'}
    `('a config file at $config', ({ config, expected }) => {
        expect(ownGlobRootValue(pathToFileURL(config))).toBe(expected);
    });
});
