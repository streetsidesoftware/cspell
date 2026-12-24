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
        ${'20.19.0'}
        ${'22.14.0'}
    `('assertSupportedRuntime rejects Node.js $node', ({ node }) => {
        const message = `Unsupported NodeJS version (${node}); ${npmPackage.engines.node} is required`;
        expect(() => assertSupportedRuntime({ ...process.versions, node })).toThrow(new ApplicationError(message));
    });
});
