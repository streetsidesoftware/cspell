import type { CSpellReporter, ReporterSettings } from '@cspell/cspell-types';
import { pathToShow } from 'cspell-lib';
import { describe, expect, test, vi } from 'vitest';

import { ApplicationError } from '../util/errors.js';
import { loadReporters } from './reporters.js';

vi.mock('cspell-lib', async (importOriginal) => {
    const lib = await importOriginal<typeof import('cspell-lib')>();
    return { ...lib, pathToShow: vi.fn(lib.pathToShow) };
});

const defaultReporter: CSpellReporter = {
    issue: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    error: vi.fn(),
    progress: vi.fn(),
    result: vi.fn(),
};

const oc = (obj: unknown) => expect.objectContaining(obj);
const sc = (s: string) => expect.stringContaining(s);

describe('mergeReporters', () => {
    test('loadReporters', async () => {
        const reporters: ReporterSettings[] = [['@cspell/cspell-json-reporter', { outFile: 'out.json' }]];
        const loaded = await loadReporters(reporters, defaultReporter, {});
        expect(loaded).toEqual([expect.objectContaining({})]);
    });

    test.each`
        reporter                                   | expected
        ${['@cspell/cspell-json-reporter', false]} | ${new ApplicationError('Failed to load reporter @cspell/cspell-json-reporter: cspell-json-reporter settings must be an object')}
        ${['@cspell/cspell-unknown-reporter']}     | ${oc({ message: sc("Failed to load reporter @cspell/cspell-unknown-reporter: Cannot find package '@cspell/cspell-unknown-reporter' imported from") })}
        ${'@cspell/cspell-unknown-reporter'}       | ${oc({ message: sc("Failed to load reporter @cspell/cspell-unknown-reporter: Cannot find package '@cspell/cspell-unknown-reporter'") })}
    `('loadReporters fail $reporter', async ({ reporter, expected }) => {
        const reporters: ReporterSettings[] = [reporter];
        const r = loadReporters(reporters, defaultReporter, {});
        await expect(r).rejects.toEqual(expected);
    });

    test('a reporter shown as written leaves out the cause', async () => {
        const written = '${env:CSPELL_TEST_DIR}/reporter.mjs';
        vi.mocked(pathToShow).mockResolvedValueOnce(written);
        const r = loadReporters(['@cspell/cspell-unknown-reporter'], defaultReporter, {});
        await expect(r).rejects.toEqual(new ApplicationError(`Failed to load reporter ${written}`));
    });
});
