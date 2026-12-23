import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { toFileDirURL } from '@cspell/url';
import type { IConfigLoader } from 'cspell-lib';
import { createConfigLoader, getDefaultConfigLoader } from 'cspell-lib';
import { describe, expect, test, vi } from 'vitest';

import { pathSamples } from '../test/test.helper.js';
import { createRequestConfigLoader, DisposableRequestConfigLoader } from './RequestConfigLoader.js';
import type { RequestContext } from './RequestContext.js';

const rootUrl = toFileDirURL(path.join(pathSamples, 'environment_config'));

const context: RequestContext = {
    rootHref: rootUrl.href,
    isRootGiven: true,
    legacyGlobBehavior: undefined,
    envSubstitution: undefined,
};

describe('RequestConfigLoader', () => {
    test('each request has its own cspell-lib loader', () => {
        using a = createRequestConfigLoader(context);
        using b = createRequestConfigLoader(context);
        const loaderA = a.getDocumentConfigOptions({ config: {}, urls: [] }).configLoader;
        const loaderB = b.getDocumentConfigOptions({ config: {}, urls: [] }).configLoader;
        expect(loaderA).toBeDefined();
        expect(loaderA).not.toBe(loaderB);
        expect(loaderA).not.toBe(getDefaultConfigLoader());
    });

    test('loads the config and gives the options for the documents', async () => {
        using loader = createRequestConfigLoader(context);
        const configInfo = await loader.loadConfig(path.join(pathSamples, 'environment_config/cspell.custom.json'));
        expect(configInfo.urls).toEqual([
            pathToFileURL(path.join(pathSamples, 'environment_config/cspell.custom.json')),
        ]);
        expect(loader.getDocumentConfigOptions(configInfo)).toEqual({
            configLoader: expect.any(Object),
            root: rootUrl,
            stopConfigSearchAt: [{ url: rootUrl, exclusive: true }],
        });
    });

    test('`using` and `dispose` dispose the cspell-lib loader', () => {
        const libLoader: IConfigLoader = createConfigLoader();
        const dispose = vi.spyOn(libLoader, 'dispose');
        {
            using _ = new DisposableRequestConfigLoader(libLoader, rootUrl);
            expect(dispose).not.toHaveBeenCalled();
        }
        expect(dispose).toHaveBeenCalledTimes(1);
        new DisposableRequestConfigLoader(libLoader, rootUrl).dispose();
        expect(dispose).toHaveBeenCalledTimes(2);
    });
});
