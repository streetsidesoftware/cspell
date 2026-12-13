import { describe, expect, test } from 'vitest';

import { extractImportWarnings } from './extractImportErrors.js';

describe('extractImportWarnings', () => {
    const warning = { code: 'test-warning', message: 'A test warning.' };
    const withWarning = { filename: 'with-warning.json', warnings: [warning] };
    const withoutWarning = { filename: 'without-warning.json' };
    const withNoWarnings = { filename: 'no-warnings.json', warnings: [] };

    test.each`
        settings                                                                                                    | expected
        ${{}}                                                                                                       | ${[]}
        ${{ __importRef: withWarning }}                                                                             | ${[withWarning]}
        ${{ __importRef: withoutWarning }}                                                                          | ${[]}
        ${{ __importRef: withNoWarnings }}                                                                          | ${[]}
        ${{ __imports: new Map([[withWarning.filename, withWarning], [withoutWarning.filename, withoutWarning]]) }} | ${[withWarning]}
    `('$settings', ({ settings, expected }) => {
        expect(extractImportWarnings(settings)).toEqual(expected);
    });
});
