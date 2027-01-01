import type { UserConfig } from 'tsdown';
import { defineConfig } from 'tsdown';

export default defineConfig({
    entry: ['./config.ts'],
    outDir: 'dist',
    format: ['esm'],
    fixedExtension: false,
    target: 'Node22',
    clean: false,
    dts: true,
    sourcemap: false,
    deps: { neverBundle: ['tsdown'] },
}) as UserConfig;
