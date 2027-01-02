import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('fs', () => ({
    promises: {
        writeFile: async () => undefined,
        mkdir: async () => undefined,
    },
}));

import { promises as fs } from 'node:fs';
import * as path from 'node:path';

import type { CSpellReporter } from '@cspell/cspell-types';
import { MessageTypes } from '@cspell/cspell-types';

import { getReporter } from './index.js';

describe('getReporter', () => {
    let mockWriteFile = vi.spyOn(fs, 'writeFile');

    beforeEach(() => {
        vi.resetAllMocks();
        mockWriteFile = vi.spyOn(fs, 'writeFile');
    });

    afterEach(() => {
        vi.resetAllMocks();
        mockWriteFile.mockReset();
    });

    test('receives directive issues', () => {
        expect(getReporter({ outFile: 'out.json' }).features).toEqual({ issueType: true });
    });

    test('throws for invalid config', () => {
        expect(() => getReporter({ outFile: {} })).toThrowErrorMatchingSnapshot();
    });

    test('saves json to file', async () => {
        const reporter = getReporter({ outFile: 'out.json' });
        await runReporter(reporter);
        expect(mockWriteFile).toHaveBeenCalledTimes(1);

        expect(mockWriteFile.mock.calls[0][0]).toEqual(path.join(process.cwd(), 'out.json'));
        expect(mockWriteFile.mock.calls[0][1]).toMatchSnapshot();
    });

    test.each`
        settings
        ${undefined}
        ${{ outFile: undefined }}
        ${{ outFile: 'stdout' }}
        ${{ outFile: 'stderr' }}
    `('saves json to stdout/stderr $settings', async ({ settings }) => {
        const stdout = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        const stderr = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const reporter = getReporter(settings);
        await runReporter(reporter);
        expect(joinCalls(stderr.mock.calls)).toMatchSnapshot();
        expect(joinCalls(stdout.mock.calls)).toMatchSnapshot();
    });

    test.each`
        settings
        ${undefined}
        ${{ outFile: undefined }}
        ${{ outFile: 'stdout' }}
        ${{ outFile: 'stderr' }}
    `('saves json to console $settings', async ({ settings }) => {
        const console = {
            log: vi.fn(),
            error: vi.fn(),
            warn: vi.fn(),
        };

        const reporter = getReporter(settings, { console });
        await runReporter(reporter);
        expect(joinCalls(console.error.mock.calls)).toMatchSnapshot();
        expect(joinCalls(console.log.mock.calls)).toMatchSnapshot();
    });

    test.each`
        error                                                                | expected
        ${new TypeError('wrong type')}                                       | ${{ name: 'TypeError', message: 'wrong type' }}
        ${Object.assign(new Error('not found'), { code: 'ENOENT' })}         | ${{ name: 'Error', message: 'not found', code: 'ENOENT' }}
        ${{ name: 'Custom', message: 'not an Error', url: 'file:///a.txt' }} | ${{ name: 'Custom', message: 'not an Error', url: 'file:///a.txt' }}
    `('saves the name and message of $error', async ({ error, expected }) => {
        const console = { log: vi.fn(), error: vi.fn(), warn: vi.fn() };
        const reporter = getReporter(undefined, { console });
        reporter.error('Configuration', error);
        await reporter.result({ files: 0, filesWithIssues: new Set(), issues: 0, errors: 1, cachedFiles: 0 });
        const output = JSON.parse(joinCalls(console.log.mock.calls));
        expect(output.error).toEqual([{ message: 'Configuration', error: expected }]);
    });

    test('saves additional data', async () => {
        const reporter = getReporter({ outFile: 'out.json', verbose: true, debug: true, progress: true });
        await runReporter(reporter);
        expect(fs.writeFile).toHaveBeenCalledTimes(1);
        expect(mockWriteFile.mock.calls[0][0]).toEqual(path.join(process.cwd(), 'out.json'));
        expect(mockWriteFile.mock.calls[0][1]).toMatchSnapshot();
    });
});

function joinCalls(calls: any[][]): string {
    return calls.map((call) => call.join('<>')).join('\n');
}

async function runReporter(reporter: Required<CSpellReporter>): Promise<void> {
    reporter.debug('foo');
    reporter.debug('bar');

    reporter.error('something went wrong', new Error('oh geez'));

    reporter.info('some logs', MessageTypes.Info);
    reporter.info('some warnings', MessageTypes.Warning);
    reporter.info('some debug logs', MessageTypes.Debug);

    // cSpell:disable
    reporter.issue({
        text: 'fulll',
        offset: 13,
        line: { text: 'This text is fulll of errrorrrs.', offset: 0 },
        row: 1,
        col: 14,
        uri: 'text.txt',
        context: { text: 'This text is fulll of errrorrrs.', offset: 0 },
    });
    // cSpell:enable

    // cSpell:disable
    reporter.issue({
        text: 'errrorrrs',
        offset: 22,
        line: { text: 'This text is fulll of errrorrrs.', offset: 0 },
        row: 1,
        col: 23,
        uri: 'text.txt',
        context: { text: 'fulll of errrorrrs.', offset: 13 },
    });
    // cSpell:enable

    reporter.progress({
        type: 'ProgressFileComplete',
        fileNum: 1,
        fileCount: 1,
        filename: 'text.txt',
        elapsedTimeMs: 349.058747,
        processed: true,
        numErrors: 2,
    });

    await reporter.result({
        files: 1,
        filesWithIssues: new Set(['text.txt']),
        issues: 2,
        errors: 1,
        cachedFiles: 0,
    });
}
