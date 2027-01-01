import type { UserConfig } from '@internal/tsdown';
import { createConfig, deps } from '@internal/tsdown';

const baseConfig: UserConfig = {
    entry: ['src/index.ts'],
    outDir: 'dist',
    fixedExtension: false,
    platform: 'neutral',
    ...deps({ onlyBundle: ['gensequence'] }),
};

const apiConfig: UserConfig = {
    entry: { api: 'src/index.ts' },
    outDir: 'api',
    fixedExtension: false,
    platform: 'neutral',
    dts: { dtsOnly: true, sourcemap: false },
    banner: '// This file is generated from the files in src/, by tsdown.config.ts',
    clean: false, // keep `api/README.md`
};

const config: UserConfig[] = createConfig([baseConfig, apiConfig]);

export default config;
