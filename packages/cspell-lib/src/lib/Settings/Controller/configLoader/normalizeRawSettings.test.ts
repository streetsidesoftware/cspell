import { fileURLToPath, pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { normalizeGitignoreRoot, normalizeSettingsGlobs } from './normalizeRawSettings.js';

const pathToSettings = '/path/to/settings.json';
const defaultSettingsUrl = pathToFileURL(pathToSettings);
const defaultSettingsPath = fileURLToPath(defaultSettingsUrl);

describe('normalize settings', () => {
    test.each`
        settings                                    | settingsUrl                              | expected
        ${{}}                                       | ${defaultSettingsUrl}                    | ${{}}
        ${{ files: [], ignorePaths: [], id: 'id' }} | ${defaultSettingsUrl}                    | ${{ files: [], ignorePaths: [] }}
        ${{ files: [], ignorePaths: undefined }}    | ${defaultSettingsUrl}                    | ${{ files: [] }}
        ${{ files: ['*.md'] }}                      | ${defaultSettingsUrl}                    | ${{ files: [{ glob: '*.md', source: defaultSettingsPath }] }}
        ${{ files: ['*.md'] }}                      | ${'vscode-vfs:///path/to/settings.json'} | ${{ files: [{ glob: '*.md', source: 'vscode-vfs:///path/to/settings.json' }] }}
        ${{ files: ['**/*.md'] }}                   | ${defaultSettingsUrl}                    | ${{ files: [{ glob: '**/*.md', source: defaultSettingsPath }] }}
        ${{ ignorePaths: ['**/*.md'] }}             | ${defaultSettingsUrl}                    | ${{ ignorePaths: [{ glob: '**/*.md', source: defaultSettingsPath }] }}
    `('normalizeSettingsGlobs $settings $settingsUrl', ({ settings, settingsUrl, expected }) => {
        expect(normalizeSettingsGlobs(settings, new URL(settingsUrl))).toEqual(expected);
    });
});

describe('normalizeGitignoreRoot', () => {
    test.each`
        gitignoreRoot
        ${''}
        ${['']}
        ${['', '']}
    `('empty roots leave the setting unset: $gitignoreRoot', ({ gitignoreRoot }) => {
        expect(normalizeGitignoreRoot({ gitignoreRoot }, defaultSettingsUrl)).toEqual({});
    });

    test('an empty list is kept', () => {
        expect(normalizeGitignoreRoot({ gitignoreRoot: [] }, defaultSettingsUrl)).toEqual({ gitignoreRoot: [] });
    });

    test('an empty root next to another root is dropped', () => {
        const result = normalizeGitignoreRoot({ gitignoreRoot: ['', '.'] }, defaultSettingsUrl);
        expect(result.gitignoreRoot).toHaveLength(1);
        expect(result).toEqual(normalizeGitignoreRoot({ gitignoreRoot: ['.'] }, defaultSettingsUrl));
    });
});
