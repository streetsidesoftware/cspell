import { fileURLToPath } from 'node:url';

import { defineConfig } from '@cspell/cspell-types';

const reporter = fileURLToPath(new URL('dist/index.js', import.meta.url));

export default defineConfig({
    version: '0.2',
    ignoreWords: ['sarif', 'srcroot'],
    ignorePaths: ['node_modules', 'dist', 'coverage', 'temp'],
    reporters: [[reporter, { outFile: 'temp/cspell.sarif' }]],
});
