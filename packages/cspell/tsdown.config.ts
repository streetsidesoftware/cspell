import type { UserConfig } from '@internal/tsdown';
import { createConfig } from '@internal/tsdown';

/**
 * The public API files in `api/`, one for each package entry point.
 */
const apiEntries: Record<string, string> = {
    api: 'src/index.mts',
    app: 'src/app.mts',
    application: 'src/application.mts',
    commonJsApi: 'src/commonJsApi.ts',
};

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
    ...Object.entries(apiEntries).map(([name, file]) => apiConfig(name, file)),
]) as UserConfig[];

/**
 * One build for each entry point, so the API files share no chunks with hashed names.
 */
function apiConfig(name: string, file: string): UserConfig {
    return {
        entry: { [name]: file },
        outDir: 'api',
        format: ['esm'],
        fixedExtension: false,
        dts: { dtsOnly: true, sourcemap: false },
        sourcemap: 'hidden',
        clean: true,
    };
}
