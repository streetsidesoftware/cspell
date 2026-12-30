import { describe, expect, test } from 'vitest';

import { npmPackage } from '../pkgInfo.js';
import { ApplicationError } from './errors.js';
import { assertSupportedRuntime } from './runtimeVersion.js';

describe('runtimeVersion', () => {
    test.each`
        runtime              | versions
        ${'current Node.js'} | ${{}}
        ${'Deno'}            | ${{ node: '22.14.0', deno: '2.3.7' }}
        ${'Bun'}             | ${{ node: '22.6.0', bun: '1.2.17' }}
    `('assertSupportedRuntime accepts $runtime', ({ versions }) => {
        expect(() => assertSupportedRuntime({ ...process.versions, ...versions })).not.toThrow();
    });

    test.each`
        node
        ${'24.0.0-rc.1'}
        ${'26.0.0-v8-canary20251024a1b2c3d4e5'}
        ${'27.0.0-nightly20261201a1b2c3d4e5'}
    `('assertSupportedRuntime accepts Node.js prerelease $node', ({ node }) => {
        expect(() => assertSupportedRuntime({ ...process.versions, node })).not.toThrow();
    });

    test.each`
        node
        ${'20.19.0'}
        ${'22.14.0'}
        ${'22.18.0-nightly20250701a1b2c3d4e5'}
    `('assertSupportedRuntime rejects Node.js $node', ({ node }) => {
        const message = `Unsupported NodeJS version (${node}); ${npmPackage.engines.node} is required`;
        expect(() => assertSupportedRuntime({ ...process.versions, node })).toThrow(new ApplicationError(message));
    });
});
