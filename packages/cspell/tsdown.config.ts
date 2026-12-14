import type { UserConfig } from '@internal/tsdown';
import { createConfig } from '@internal/tsdown';

/**
 * The public API files in `api/`, one for each package entry point.
 */
const apiEntries: Record<string, string>[] = [
    { api: 'src/index.mts' },
    { app: 'src/app.mts' },
    { application: 'src/application.mts' },
    { commonJsApi: 'src/commonJsApi.ts' },
];

export default createConfig([
    {
        entry: ['src/index.mts', 'src/app.mts', 'src/application.mts'],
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
 * One build for each entry point, so the API files share no chunks with hashed names.
 */
function apiConfig(entry: Record<string, string>): UserConfig {
    return {
        entry,
        outDir: 'api',
        format: ['esm'],
        fixedExtension: false,
        dts: { dtsOnly: true, sourcemap: false },
        sourcemap: 'hidden',
        clean: true,
    };
}
