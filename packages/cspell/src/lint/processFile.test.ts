import path from 'node:path';

import type { CSpellSettingsWithSourceTrace, ImportFileRef } from 'cspell-lib';
import { describe, expect, test } from 'vitest';

import type { ProcessFileReporter } from '../reporters/LintFileResult.js';
import type { ProcessFileOptions } from './processFile.js';
import { reportConfigProblems } from './processFile.js';

describe('reportConfigProblems', () => {
    test('reports each config file error, then its warnings, once per run', () => {
        const error = new Error('A test error.');
        const warningA = new Error('A test warning for a.');
        const warningB = new Error('A test warning for b.');
        const refs: ImportFileRef[] = [
            { filename: path.resolve('a.json'), error, warnings: [warningA] },
            { filename: path.resolve('b.json'), warnings: [warningB] },
            { filename: path.resolve('c.json') },
        ];
        const config: CSpellSettingsWithSourceTrace = { __imports: new Map(refs.map((ref) => [ref.filename, ref])) };
        const calls: unknown[][] = [];
        const reporter: ProcessFileReporter = {
            info: (...params) => calls.push(['info', ...params]),
            debug: (...params) => calls.push(['debug', ...params]),
            error: (...params) => calls.push(['error', ...params]),
            warning: (...params) => calls.push(['warning', ...params]),
        };
        const options = { configErrors: new Set<string>(), configWarnings: new Set<string>() } as ProcessFileOptions;

        expect(reportConfigProblems(reporter, config, options)).toBe(1);
        expect(reportConfigProblems(reporter, config, options)).toBe(0);
        expect(calls).toEqual([
            ['error', 'Configuration Error:', error],
            ['warning', 'A test warning for a.\n  File: "a.json"', warningA],
            ['warning', 'A test warning for b.\n  File: "b.json"', warningB],
        ]);
    });
});
