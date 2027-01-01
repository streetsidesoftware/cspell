import type { UserConfig } from '@internal/tsdown';
import { createConfig } from '@internal/tsdown';

/**
 * The package entry points, one build each, so the API files in `api/` share no chunks with hashed names.
 */
const apiEntries: Record<string, string>[] = [
    { api: 'src/index.mts' },
    { app: 'src/app.mts' },
    { application: 'src/api.mts' },
    { commonJsApi: 'src/commonJsApi.ts' },
];

export default createConfig([
    {
        entry: { index: 'src/index.mts', app: 'src/app.mts', application: 'src/api.mts' },
        outDir: 'dist/esm',
        format: ['esm'],
        fixedExtension: false,
    },
    {
        entry: ['src/commonJsApi.ts'],
        outDir: 'dist/cjs',
        format: ['cjs'],
        fixedExtension: true,
    },
    ...apiEntries.map((entry) => apiConfig(entry)),
]) as UserConfig[];

/**
 * The declaration-only build of one entry point into `api/`.
 */
function apiConfig(entry: Record<string, string>): UserConfig {
    return {
        entry,
        outDir: 'api',
        format: ['esm'],
        fixedExtension: false,
        dts: { dtsOnly: true, sourcemap: false },
        banner: '// This file is generated from the files in src/, by tsdown.config.ts',
        clean: true,
    };
}
