import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { getDefaultConfigLoader } from 'cspell-lib';
import { describe, expect, onTestFinished, test, vi } from 'vitest';

import { pathPackageRoot } from '../test/test.helper.js';
import { createRunConfigLoader } from './runConfigLoader.js';

const tsConfig = pathToFileURL(path.join(pathPackageRoot, 'fixtures/features/ts-config/cspell.config.ts'));

describe('createRunConfigLoader', () => {
    test('each run has its own loader', () => {
        using a = createRunConfigLoader();
        using b = createRunConfigLoader();
        expect(a).not.toBe(b);
        expect(a).not.toBe(getDefaultConfigLoader());
    });

    test('a trusted loader finds a TypeScript config', async () => {
        using loader = createRunConfigLoader();
        expect(loader.isTrusted).toBe(true);
        expect(await loader.searchForConfigFileLocation(tsConfig)).toEqual(tsConfig);
    });

    test('is untrusted when the default loader is untrusted', async () => {
        const defaultLoader = getDefaultConfigLoader();
        defaultLoader.setIsTrusted(false);
        onTestFinished(() => defaultLoader.setIsTrusted(true));

        using loader = createRunConfigLoader();
        expect(loader.isTrusted).toBe(false);
        expect(await loader.searchForConfigFileLocation(tsConfig)).not.toEqual(tsConfig);
    });

    test('is disposed when it goes out of scope', () => {
        const dispose = vi.fn();
        {
            using loader = createRunConfigLoader();
            vi.spyOn(loader, 'dispose').mockImplementation(dispose);
            expect(dispose).not.toHaveBeenCalled();
        }
        expect(dispose).toHaveBeenCalledOnce();
    });
});
