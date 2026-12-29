import fs from 'node:fs/promises';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { toFileDirURL } from '@cspell/url';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { createTempFolder } from '../test/test.helper.js';
import { ConfigReadError } from '../util/errors.js';
import type { InitialConfigOptions } from './initialConfig.js';
import { determineInitialConfig } from './initialConfig.js';
import { RequestConfigLoader } from './RequestConfigLoader.js';

describe('determineInitialConfig', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    test.each`
        options                            | expected
        ${{}}                              | ${{ language: 'fr', languageId: 'php', loadDefaultConfiguration: true, validateDirectives: true }}
        ${{ locale: 'de' }}                | ${{ language: 'de' }}
        ${{ locale: '' }}                  | ${{ language: 'fr' }}
        ${{ languageId: 'cpp' }}           | ${{ languageId: 'cpp' }}
        ${{ languageId: '' }}              | ${{ languageId: 'php' }}
        ${{ defaultConfiguration: false }} | ${{ loadDefaultConfiguration: false }}
        ${{ validateDirectives: false }}   | ${{ validateDirectives: false }}
        ${{ configSearch: false }}         | ${{ noConfigSearch: true }}
        ${{ configSearch: true }}          | ${{ noConfigSearch: false }}
    `('options override the config file: $options', async ({ options, expected }) => {
        const root = await createProject({
            language: 'fr',
            languageId: 'php',
            loadDefaultConfiguration: true,
            validateDirectives: true,
        });
        using initial = await determineInitialConfig({ root, ...options });
        expect(initial.config).toEqual(expect.objectContaining(expected));
    });

    test('--root: finds the config of another folder', async () => {
        const root = await createProject({ words: ['zqxroot'] });
        using initial = await determineInitialConfig({ root });
        expect(initial.urls).toEqual([pathToFileURL(path.join(root, 'cspell.json'))]);
        expect(initial.config.words).toEqual(['zqxroot']);
    });

    test('CSPELL_ROOT: finds the config of another folder', async () => {
        const root = await createProject({ words: ['zqxroot'] });
        vi.stubEnv('CSPELL_ROOT', root);
        using initial = await determineInitialConfig({});
        expect(initial.urls).toEqual([pathToFileURL(path.join(root, 'cspell.json'))]);
    });

    test('--config: merges several files in order', async () => {
        const root = await createProject({ words: ['zqxone'], language: 'en' });
        const second = path.join(root, 'second.json');
        await fs.writeFile(second, JSON.stringify({ words: ['zqxtwo'], language: 'fr' }));
        using initial = await determineInitialConfig({ config: [path.join(root, 'cspell.json'), second] });
        expect(initial.config).toEqual(expect.objectContaining({ words: ['zqxone', 'zqxtwo'], language: 'fr' }));
    });

    test('--stop-config-search-at: does not search above the folder', async () => {
        const root = await createProject({ words: ['zqxroot'] });
        const child = path.join(root, 'child');
        await fs.mkdir(child, { recursive: true });
        using found = await determineInitialConfig({ root: child });
        expect(found.config.words).toEqual(['zqxroot']);
        using stopped = await determineInitialConfig({ root: child, stopConfigSearchAt: [child] });
        expect(stopped.urls).toEqual([]);
        expect(stopped.stopConfigSearchAt).toEqual([toFileDirURL(child)]);
    });

    test('--no-env-substitution: rejects a config that needs a variable replaced', async () => {
        vi.stubEnv('ZQX_NAME', 'words');
        const root = await createProject({ import: ['./${env:ZQX_NAME}.json'] });
        await fs.writeFile(path.join(root, 'words.json'), JSON.stringify({ words: ['zqxenv'] }));
        using initial = await determineInitialConfig({ root });
        expect(initial.config.words).toEqual(['zqxenv']);
        await expect(determineInitialConfig({ root, envSubstitution: false })).rejects.toThrow(ConfigReadError);
    });

    test('disposes the config loader', async () => {
        const dispose = vi.spyOn(RequestConfigLoader.prototype, 'dispose');
        const options: InitialConfigOptions = { root: await createProject({}) };
        {
            using _ = await determineInitialConfig(options);
            expect(dispose).not.toHaveBeenCalled();
        }
        expect(dispose).toHaveBeenCalledTimes(1);
    });

    test('disposes the config loader when a config cannot be read', async () => {
        const dispose = vi.spyOn(RequestConfigLoader.prototype, 'dispose');
        await expect(determineInitialConfig({ config: 'missing.json' })).rejects.toThrow(ConfigReadError);
        expect(dispose).toHaveBeenCalledTimes(1);
    });
});

async function createProject(config: object): Promise<string> {
    const root = await createTempFolder(import.meta.url);
    await fs.writeFile(path.join(root, 'cspell.json'), JSON.stringify(config));
    return root;
}

// cspell:ignore zqxroot zqxone zqxtwo zqxenv
