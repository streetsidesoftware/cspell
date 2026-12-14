import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Issue, RunResult } from '@cspell/cspell-types';
import { IssueType } from '@cspell/cspell-types';
import { describe, expect, test, vi } from 'vitest';

import { getReporter } from './index.js';

const temp = fileURLToPath(new URL('../temp/', import.meta.url));
const summary: RunResult = { files: 1, filesWithIssues: new Set(), issues: 0, errors: 0 };
const word: Issue = {
    uri: 'README.md',
    text: 'hello',
    row: 1,
    col: 1,
    offset: 0,
    line: { text: 'hello hello', offset: 0 },
};

function capture(settings?: unknown) {
    const output = { log: vi.fn<(text: string) => void>(), error: vi.fn<(text: string) => void>(), warn: vi.fn() };
    const reporter = getReporter(settings, { console: output });
    async function finish(result = summary) {
        await reporter.result(result);
        expect(output.log).toHaveBeenCalledOnce();
        expect(output.error).not.toHaveBeenCalled();
        expect(output.warn).not.toHaveBeenCalled();
        return JSON.parse(output.log.mock.calls[0][0]);
    }
    return { reporter, output, finish };
}

function expectLiteralMessage({ text }: { text: string }, expected: string) {
    expect(text).toMatch(/^(?:[^{}]|\{\{|\}\})*$/);
    expect(text.replaceAll('{{', '{').replaceAll('}}', '}')).toBe(expected);
}

describe('output', () => {
    test.each([undefined, {}, { outFile: undefined }, { outFile: '' }, { outFile: 'stdout' }])(
        'writes a single clean run to stdout for %j',
        async (settings) => {
            const { reporter, finish } = capture(settings);
            reporter.debug('details');
            reporter.info('checking', 'Info');
            const log = await finish();
            expect(log).toEqual({
                $schema: 'https://docs.oasis-open.org/sarif/sarif/v2.1.0/os/schemas/sarif-schema-2.1.0.json',
                version: '2.1.0',
                runs: [
                    {
                        tool: {
                            driver: {
                                name: 'cspell',
                                rules: [
                                    { id: 'cspell/spelling', shortDescription: { text: 'Unknown word' } },
                                    { id: 'cspell/forbidden', shortDescription: { text: 'Forbidden word' } },
                                    { id: 'cspell/directive', shortDescription: { text: 'Invalid directive' } },
                                ],
                            },
                        },
                        columnKind: 'utf16CodeUnits',
                        invocations: [{ executionSuccessful: true, toolExecutionNotifications: [] }],
                        results: [],
                    },
                ],
            });
        },
    );

    test('uses only stderr when requested', async () => {
        const { reporter, output } = capture({ outFile: 'stderr' });
        await reporter.result(summary);
        expect(output.log).not.toHaveBeenCalled();
        expect(output.warn).not.toHaveBeenCalled();
        expect(output.error).toHaveBeenCalledOnce();
        expect(JSON.parse(output.error.mock.calls[0][0]).runs[0].results).toEqual([]);
    });

    test.for([null, false, 1, 'path', ['file']])('rejects invalid settings %j', (settings) => {
        expect(() => getReporter(settings)).toThrow('settings must be an object');
    });

    test.for([null, 1, false, {}, ['file']])('rejects a non-string outFile %j', (outFile) => {
        expect(() => getReporter({ outFile })).toThrow('settings.outFile must be a string');
    });

    test.each(['root', 'cwd', 'absolute'])('creates missing directories and finishes writing (%s)', async (base) => {
        await mkdir(temp, { recursive: true });
        const root = await mkdtemp(path.join(temp, 'report-'));
        const file = path.join(root, 'reports', 'cspell.sarif');
        const config = base === 'cwd' ? {} : { root };
        const outFile = base === 'absolute' ? file : path.relative(config.root ?? process.cwd(), file);
        const reporter = getReporter({ outFile }, config);
        await reporter.result(summary);
        expect(JSON.parse(await readFile(file, 'utf8')).runs[0].results).toEqual([]);
    });

    test('rejects a write to a directory', async () => {
        await mkdir(temp, { recursive: true });
        const reporter = getReporter({ outFile: temp });
        await expect(reporter.result(summary)).rejects.toThrow();
    });
});

describe('issues', () => {
    test('reports every issue once in order, including repeated words', async () => {
        const { reporter, finish } = capture();
        expect(reporter.features).toEqual({ issueType: true });
        const issues: Issue[] = [
            word,
            { ...word, col: 7, offset: 6 },
            { ...word, isFlagged: true },
            { ...word, issueType: IssueType.directive, isFlagged: true },
        ];
        reporter.progress({
            type: 'ProgressFileComplete',
            fileNum: 1,
            fileCount: 1,
            filename: 'README.md',
            processed: true,
            elapsedTimeMs: 1,
            numErrors: issues.length,
            issues,
        });
        for (const issue of issues) reporter.issue(issue);
        const [run] = (await finish({ ...summary, issues: issues.length })).runs;
        expect(run.invocations[0].executionSuccessful).toBe(true);
        expect(run.results).toHaveLength(issues.length);
        const expected = [
            [0, 'Unknown word: "hello"', 1],
            [0, 'Unknown word: "hello"', 7],
            [1, 'Forbidden word: "hello"', 1],
            [2, 'Invalid directive: "hello"', 1],
        ] as const;
        for (const [i, [ruleIndex, text, col]] of expected.entries()) {
            expect(run.results[i]).toEqual({
                ruleId: run.tool.driver.rules[ruleIndex].id,
                ruleIndex,
                level: 'warning',
                message: { text },
                locations: [
                    {
                        physicalLocation: {
                            artifactLocation: { uri: 'README.md', uriBaseId: '%SRCROOT%' },
                            region: { startLine: 1, startColumn: col, endColumn: col + 5 },
                        },
                    },
                ],
            });
        }
    });

    test('preserves literal braces and special characters in the reported word', async () => {
        const { reporter, finish } = capture();
        const text = '"{0} & < > \\ 🌍';
        reporter.issue({ ...word, text, uri: undefined });
        const [result] = (await finish()).runs[0].results;
        expectLiteralMessage(result.message, `Unknown word: "${text}"`);
        expect(result.locations).toEqual([]);
    });

    test('preserves placeholders, doubled braces and unmatched braces in custom messages', async () => {
        const { reporter, finish } = capture();
        const message = 'Check "{3}"\n{{again}} } {';
        reporter.issue({ ...word, message, uri: 'stdin:///' });
        const [result] = (await finish()).runs[0].results;
        expectLiteralMessage(result.message, message);
        expect(result.locations).toEqual([]);
    });

    test.each(['../\uD800.md', 'file:///src/\uDC00.md'])('keeps the issue without a malformed path %j', async (uri) => {
        const { reporter, finish } = capture();
        reporter.issue({ ...word, uri });
        expect((await finish()).runs[0].results).toMatchObject([
            { message: { text: 'Unknown word: "hello"' }, locations: [] },
        ]);
    });

    test('retains the file without an invalid region', async () => {
        const { reporter, finish } = capture();
        reporter.issue({ ...word, col: 0 });
        expect((await finish()).runs[0].results[0].locations).toEqual([
            { physicalLocation: { artifactLocation: { uri: 'README.md', uriBaseId: '%SRCROOT%' } } },
        ]);
    });
});

describe('processing errors', () => {
    test('escapes braces in both the error summary and the missing filename', async () => {
        const { reporter, finish } = capture();
        reporter.error('Loading {config}:', new Error('File not found: "absent{0}.md"'));
        const [notification] = (await finish()).runs[0].invocations[0].toolExecutionNotifications;
        expectLiteralMessage(notification.message, 'Loading {config}: File not found: "absent{0}.md"');
    });

    test.each([false, true])('keeps processing errors separate from issues (mixed = %s)', async (mixed) => {
        const { reporter, finish } = capture();
        const other = capture();
        reporter.error('Failed to read README.md', new Error('File missing'));
        reporter.error('Linter:', new Error('Missing input'));
        if (mixed) reporter.issue(word);
        const [run] = (await finish()).runs;
        expect(run.results).toHaveLength(mixed ? 1 : 0);
        expect(run.invocations).toEqual([
            {
                executionSuccessful: false,
                toolExecutionNotifications: [
                    { level: 'error', message: { text: 'Failed to read README.md: File missing' } },
                    { level: 'error', message: { text: 'Linter: Missing input' } },
                ],
            },
        ]);
        const [clean] = (await other.finish()).runs;
        expect(clean.results).toEqual([]);
        expect(clean.invocations[0].executionSuccessful).toBe(true);
    });

    test('reports failure when only the final count includes errors', async () => {
        const { finish } = capture();
        const [run] = (await finish({ ...summary, errors: 1 })).runs;
        expect(run.invocations[0]).toEqual({ executionSuccessful: false, toolExecutionNotifications: [] });
    });
});
