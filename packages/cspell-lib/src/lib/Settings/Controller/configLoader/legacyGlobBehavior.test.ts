import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import { getGlobMatcherForExcluding } from '../../../globs/getGlobMatcher.js';
import {
    calculateLegacyGlobRoot,
    createLegacyGlobBehaviorWarning,
    isLegacyGlobBehaviorWarning,
    shouldWarnAboutLegacyGlobs,
} from './legacyGlobBehavior.js';

describe('calculateLegacyGlobRoot', () => {
    const root = pathToFileURL('/repo/');

    test.each`
        settings              | context                                | expected
        ${{}}                 | ${{ root }}                            | ${'${root}'}
        ${{}}                 | ${{ root, legacyGlobBehavior: false }} | ${undefined}
        ${{}}                 | ${{}}                                  | ${undefined}
        ${{ version: '0.2' }} | ${{ root }}                            | ${undefined}
        ${{ version: '0.1' }} | ${{ root }}                            | ${'${root}'}
        ${{ version: '0.1' }} | ${{ root, legacyGlobBehavior: false }} | ${'${root}'}
        ${{ version: '0.1' }} | ${{}}                                  | ${'${cwd}'}
    `('$settings with $context', ({ settings, context, expected }) => {
        expect(calculateLegacyGlobRoot(settings, context)).toBe(expected);
    });
});

describe('createLegacyGlobBehaviorWarning', () => {
    test.each`
        configFile                               | globRoot
        ${'/project/cspell.json'}                | ${'.'}
        ${'/project/.vscode/cspell.json'}        | ${'..'}
        ${'/project/.config/cspell.config.yaml'} | ${'..'}
    `('$configFile', ({ configFile, globRoot }) => {
        const configUrl = new URL(configFile, 'file:///');
        const warning = createLegacyGlobBehaviorWarning(configUrl);
        expect(warning).toBeInstanceOf(Error);
        expect(warning).toEqual(expect.objectContaining({ configUrl, globRoot }));
        expect(warning.message).not.toContain('--root');
    });
});

describe('isLegacyGlobBehaviorWarning', () => {
    test.each`
        error                                                                | expected
        ${createLegacyGlobBehaviorWarning(new URL('file:///p/cspell.json'))} | ${true}
        ${new Error('Globs in this config file use legacy behavior.')}       | ${false}
        ${undefined}                                                         | ${false}
    `('$error', ({ error, expected }) => {
        expect(isLegacyGlobBehaviorWarning(error)).toBe(expected);
    });
});

describe('shouldWarnAboutLegacyGlobs', () => {
    const root = pathToFileURL('/repo/');
    const cfgUrl = pathToFileURL('/repo/packages/a/cspell.json');
    const withDependentGlob = { ignorePaths: ['/generated/**'] };

    test.each`
        settings                                                       | context                                | expected
        ${withDependentGlob}                                           | ${{ root }}                            | ${true}
        ${withDependentGlob}                                           | ${{ root, legacyGlobBehavior: true }}  | ${true}
        ${withDependentGlob}                                           | ${{ root, legacyGlobBehavior: false }} | ${false}
        ${withDependentGlob}                                           | ${{}}                                  | ${false}
        ${{ ...withDependentGlob, version: '0.2' }}                    | ${{ root }}                            | ${false}
        ${{ ...withDependentGlob, version: '0.1' }}                    | ${{ root }}                            | ${false}
        ${{ ...withDependentGlob, globRoot: '${cwd}' }}                | ${{ root }}                            | ${false}
        ${{}}                                                          | ${{ root }}                            | ${false}
        ${{ files: ['src/**'] }}                                       | ${{ root }}                            | ${true}
        ${{ files: ['**/*.md'] }}                                      | ${{ root }}                            | ${false}
        ${{ ignorePaths: ['!**/keep/**', '${cwd}/a', '${root}/b'] }}   | ${{ root }}                            | ${false}
        ${{ ignorePaths: ['!/generated/**'] }}                         | ${{ root }}                            | ${true}
        ${{ ignorePaths: [{ glob: '/generated/**', root: '/repo' }] }} | ${{ root }}                            | ${false}
        ${{ ignorePaths: [{ glob: '/generated/**' }] }}                | ${{ root }}                            | ${true}
        ${{ overrides: [{ filename: '**/*.md' }] }}                    | ${{ root }}                            | ${false}
        ${{ overrides: [{ filename: ['**/*.md', 'docs/**'] }] }}       | ${{ root }}                            | ${true}
        ${{ ignorePaths: '/generated/**' }}                            | ${{ root }}                            | ${true}
        ${{ files: 'src/**' }}                                         | ${{ root }}                            | ${true}
        ${{ overrides: [{ words: ['x'] }] }}                           | ${{ root }}                            | ${false}
        ${{ ...withDependentGlob, globRoot: null }}                    | ${{ root }}                            | ${true}
        ${{ ignorePaths: ['node_modules', '!keep', 'generated/'] }}    | ${{ root }}                            | ${false}
        ${{ ignorePaths: ['/generated/'] }}                            | ${{ root }}                            | ${true}
        ${{ ignorePaths: [{ glob: 'node_modules' }] }}                 | ${{ root }}                            | ${false}
        ${{ overrides: [{ filename: '*.md' }] }}                       | ${{ root }}                            | ${false}
        ${{ files: ['*.md'] }}                                         | ${{ root }}                            | ${true}
    `('settings: $settings, context: $context', ({ settings, context, expected }) => {
        expect(shouldWarnAboutLegacyGlobs(settings, cfgUrl, context)).toBe(expected);
    });

    test.each`
        config                                  | expected
        ${'/repo/cspell.json'}                  | ${false}
        ${'/repo/.config/cspell.json'}          | ${false}
        ${'/repo/.vscode/cspell.json'}          | ${false}
        ${'/repo/packages/.vscode/cspell.json'} | ${true}
        ${'/repo/docs/cspell.json'}             | ${true}
    `('a config file at $config', ({ config, expected }) => {
        expect(shouldWarnAboutLegacyGlobs(withDependentGlob, pathToFileURL(config), { root })).toBe(expected);
    });
});

describe('Validate cspell-glob assumptions', () => {
    const globRoot = path.resolve('/repo/sub');
    const nestedFile = path.join(globRoot, 'a/b/generated/node_modules/file.js');

    test.each`
        glob              | expected
        ${'node_modules'} | ${true}
        ${'generated/'}   | ${true}
        ${'/generated/'}  | ${false}
        ${'a/generated/'} | ${false}
    `('an ignorePaths glob $glob matches at any depth: $expected', ({ glob, expected }) => {
        const matcher = getGlobMatcherForExcluding([glob], pathToFileURL(globRoot + path.sep));
        expect(matcher.match(nestedFile)).toBe(expected);
    });
});
