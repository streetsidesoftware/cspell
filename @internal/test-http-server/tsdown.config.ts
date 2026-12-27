import type { UserConfig } from 'tsdown';
import { defineConfig } from 'tsdown';

export default defineConfig({
    entry: ['src/index.ts'],
    outDir: 'dist',
    format: ['esm'],
    fixedExtension: false,
    // Other packages may be reading `dist` while this one builds.
    clean: false,
    dts: true,
    sourcemap: false,
}) as UserConfig;
