import * as path from 'node:path';

import { toFileDirURL } from '@cspell/url';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { createRequestContext } from './RequestContext.js';

describe('createRequestContext', () => {
    afterEach(() => {
        vi.unstubAllEnvs(); // cspell:ignore unstub
    });

    test.each`
        root         | envRoot      | folder   | isRootSpecified | comment
        ${undefined} | ${undefined} | ${'.'}   | ${false}        | ${'the current folder by default'}
        ${''}        | ${''}        | ${'.'}   | ${false}        | ${'empty values count as not set'}
        ${undefined} | ${'src'}     | ${'src'} | ${true}         | ${'CSPELL_ROOT'}
        ${'src'}     | ${undefined} | ${'src'} | ${true}         | ${'the option'}
        ${'src'}     | ${'missing'} | ${'src'} | ${true}         | ${'the option overrides CSPELL_ROOT'}
        ${''}        | ${'src'}     | ${'src'} | ${true}         | ${'CSPELL_ROOT when the option is empty'}
    `('root: $comment', async ({ root, envRoot, folder, isRootSpecified }) => {
        vi.stubEnv('CSPELL_ROOT', envRoot);
        expect(await createRequestContext({ root })).toEqual({
            rootHref: toFileDirURL(path.resolve(folder)).href,
            isRootSpecified,
            legacyGlobBehavior: undefined,
            envSubstitution: undefined,
            trustLevel: 'full',
        });
    });

    test('the trust level comes from the option and CSPELL_TRUST_LEVEL', async () => {
        vi.stubEnv('CSPELL_TRUST_LEVEL', 'low');
        expect(await createRequestContext()).toHaveProperty('trustLevel', 'low');
        expect(await createRequestContext({ trustLevel: 'zero' })).toHaveProperty('trustLevel', 'zero');
    });

    test.each`
        envRoot           | comment
        ${'missing'}      | ${'missing folder'}
        ${'package.json'} | ${'file'}
        ${'https://['}    | ${'malformed URL'}
    `('CSPELL_ROOT is a $comment', async ({ envRoot }) => {
        vi.stubEnv('CSPELL_ROOT', envRoot);
        await expect(createRequestContext()).rejects.toThrow(
            'The root, specified with --root or CSPELL_ROOT, must be an existing folder.',
        );
    });
});
