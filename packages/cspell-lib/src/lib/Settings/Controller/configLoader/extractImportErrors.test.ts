import type { ImportFileRef } from '@cspell/cspell-types';
import { describe, expect, test } from 'vitest';

import { extractImportRefs } from './extractImportErrors.js';

describe('extractImportRefs', () => {
    const withWarning: ImportFileRef = { filename: 'with-warning.json', warnings: [new Error('A test warning.')] };
    const withError: ImportFileRef = { filename: 'with-error.json', error: new Error('A test error.') };
    const plain: ImportFileRef = { filename: 'plain.json' };

    test.each`
        settings                                                                                          | expected
        ${{}}                                                                                             | ${[]}
        ${{ __importRef: plain }}                                                                         | ${[plain]}
        ${{ __imports: new Map([[withWarning.filename, withWarning], [withError.filename, withError]]) }} | ${[withWarning, withError]}
        ${{ __importRef: plain, __imports: new Map([[plain.filename, plain]]) }}                          | ${[plain]}
    `('$settings', ({ settings, expected }) => {
        expect(extractImportRefs(settings)).toEqual(expected);
    });
});
