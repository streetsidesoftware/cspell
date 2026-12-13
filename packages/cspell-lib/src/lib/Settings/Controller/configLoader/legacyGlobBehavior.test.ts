import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { legacyGlobBehaviorMovesGlobs, ownGlobRootValue } from './legacyGlobBehavior.js';

describe('legacyGlobBehaviorMovesGlobs', () => {
    const root = pathToFileURL('/repo/');
    const cfgUrl = pathToFileURL('/repo/packages/a/cspell.json');
    const tied = { ignorePaths: ['/generated/**'] };

    test.each`
        settings                                                       | context                                | expected
        ${tied}                                                        | ${{ root }}                            | ${true}
        ${tied}                                                        | ${{ root, legacyGlobBehavior: true }}  | ${true}
        ${tied}                                                        | ${{ root, legacyGlobBehavior: false }} | ${false}
        ${tied}                                                        | ${{}}                                  | ${false}
        ${{ ...tied, version: '0.2' }}                                 | ${{ root }}                            | ${false}
        ${{ ...tied, version: '0.1' }}                                 | ${{ root }}                            | ${false}
        ${{ ...tied, globRoot: '${cwd}' }}                             | ${{ root }}                            | ${false}
        ${{}}                                                          | ${{ root }}                            | ${false}
        ${{ files: ['src/**'] }}                                       | ${{ root }}                            | ${true}
        ${{ files: ['**/*.md'] }}                                      | ${{ root }}                            | ${false}
        ${{ ignorePaths: ['!**/keep/**', '${cwd}/a', '${root}/b'] }}   | ${{ root }}                            | ${false}
        ${{ ignorePaths: ['!/generated/**'] }}                         | ${{ root }}                            | ${true}
        ${{ ignorePaths: [{ glob: '/generated/**', root: '/repo' }] }} | ${{ root }}                            | ${false}
        ${{ ignorePaths: [{ glob: '/generated/**' }] }}                | ${{ root }}                            | ${true}
        ${{ overrides: [{ filename: '**/*.md' }] }}                    | ${{ root }}                            | ${false}
        ${{ overrides: [{ filename: ['**/*.md', 'docs/**'] }] }}       | ${{ root }}                            | ${true}
    `('settings: $settings, context: $context', ({ settings, context, expected }) => {
        expect(legacyGlobBehaviorMovesGlobs(settings, cfgUrl, context)).toBe(expected);
    });

    test.each`
        config                                  | expected
        ${'/repo/cspell.json'}                  | ${false}
        ${'/repo/.config/cspell.json'}          | ${false}
        ${'/repo/.vscode/cspell.json'}          | ${false}
        ${'/repo/packages/.vscode/cspell.json'} | ${true}
        ${'/repo/docs/cspell.json'}             | ${true}
    `('a config file at $config', ({ config, expected }) => {
        expect(legacyGlobBehaviorMovesGlobs(tied, pathToFileURL(config), { root })).toBe(expected);
    });
});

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
