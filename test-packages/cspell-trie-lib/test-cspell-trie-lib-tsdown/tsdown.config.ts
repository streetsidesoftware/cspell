import type { UserConfig } from '@internal/tsdown';
import { createConfig, deps } from '@internal/tsdown';

const config: UserConfig[] = createConfig([
    {
        entry: ['src/index.mts'],
        outDir: 'dist',
        format: ['esm', 'cjs'],
        ...deps({ alwaysBundle: ['cspell-trie-lib'] }),
        fixedExtension: false,
        dts: false,
        sourcemap: true,
    },
    {
        // cspell-trie-lib must work in the browser: fail on any Node.js import in it or its dependencies.
        entry: ['src/browser.mts'],
        outDir: 'dist/browser',
        platform: 'browser',
        target: 'es2023',
        ...deps({ alwaysBundle: [/./], onlyBundle: false }),
        dts: false,
        failOnWarn: true,
    },
]);

export default config;
