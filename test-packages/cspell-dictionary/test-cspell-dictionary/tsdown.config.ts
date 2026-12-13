import type { UserConfig } from '@internal/tsdown';
import { createConfig, deps } from '@internal/tsdown';

const config: UserConfig[] = createConfig([
    {
        entry: ['src/index.ts'],
        outDir: 'dist/tsdown',
        format: ['esm', 'cjs'],
        ...deps({ alwaysBundle: ['cspell-dictionary'], onlyBundle: ['fast-equals'] }),
        fixedExtension: false,
        dts: false,
        sourcemap: true,
    },
    {
        // cspell-dictionary must work in the browser: fail on any Node.js import in it or its dependencies.
        entry: ['src/browser.ts'],
        outDir: 'dist/browser',
        platform: 'browser',
        target: 'es2023',
        ...deps({ alwaysBundle: [/./], onlyBundle: false }),
        dts: false,
        failOnWarn: true,
    },
]);

export default config;
