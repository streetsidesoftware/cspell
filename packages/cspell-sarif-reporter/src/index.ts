import { mkdir, writeFile } from 'node:fs/promises';
import * as path from 'node:path';

import type { CSpellReporter, Issue, ReporterConfiguration } from '@cspell/cspell-types';
import { IssueType } from '@cspell/cspell-types';

import { getArtifactLocation, getRegion } from './location.js';

const schema = 'https://docs.oasis-open.org/sarif/sarif/v2.1.0/os/schemas/sarif-schema-2.1.0.json';

const rules = [
    { id: 'cspell/spelling', shortDescription: { text: 'Unknown word' } },
    { id: 'cspell/forbidden', shortDescription: { text: 'Forbidden word' } },
    { id: 'cspell/directive', shortDescription: { text: 'Invalid directive' } },
] as const;

export interface CSpellSarifReporterConfiguration extends ReporterConfiguration {
    /** The console to use for standard output and standard error. */
    console?: Pick<Console, 'log' | 'warn' | 'error'>;
}

/**
 * Create a reporter that writes one SARIF 2.1.0 log when cspell finishes.
 *
 * Invalid settings cause this function to throw a `TypeError` synchronously.
 * If the reporter cannot create the output directory or write the file, the promise returned by `result` rejects.
 *
 * @param settings - Set `outFile` to a file path, `"stdout"` (the default), or `"stderr"`.
 * @param config - The root folder for relative paths and the console to use.
 */
export function getReporter(
    settings: unknown = {},
    config: CSpellSarifReporterConfiguration = {},
): Required<CSpellReporter> {
    validateSettings(settings);
    const outFile = settings.outFile || 'stdout';
    const root = config.root ?? process.cwd();
    const output = config.console ?? console;
    const results: ReturnType<typeof toResult>[] = [];
    const errors: string[] = [];

    return {
        features: { issueType: true },
        issue(issue) {
            results.push(toResult(issue, root));
        },
        error(message, error) {
            errors.push(`${message.replace(/:$/, '')}: ${error.message}`);
        },
        info: () => undefined,
        debug: () => undefined,
        progress: () => undefined,
        async result(summary) {
            const invocation = {
                executionSuccessful: summary.errors === 0 && errors.length === 0,
                toolExecutionNotifications: errors.map((text) => ({ level: 'error', message: literalMessage(text) })),
            };
            const run = {
                tool: { driver: { name: 'cspell', rules } },
                columnKind: 'utf16CodeUnits',
                invocations: [invocation],
                results,
            };
            const json = JSON.stringify({ $schema: schema, version: '2.1.0', runs: [run] }, undefined, 2);

            if (outFile === 'stdout') return output.log(json);
            if (outFile === 'stderr') return output.error(json);

            const file = path.resolve(root, outFile);
            await mkdir(path.dirname(file), { recursive: true });
            await writeFile(file, json);
        },
    };
}

function validateSettings(settings: unknown): asserts settings is { outFile?: string } {
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        throw new TypeError('cspell-sarif-reporter settings must be an object');
    }
    if ('outFile' in settings && settings.outFile !== undefined && typeof settings.outFile !== 'string') {
        throw new TypeError('cspell-sarif-reporter settings.outFile must be a string');
    }
}

function literalMessage(text: string) {
    // SARIF reserves single braces for message arguments.
    return { text: text.replaceAll(/[{}]/g, (brace) => brace + brace) };
}

function toResult(issue: Issue, root: string) {
    const ruleIndex = issue.issueType === IssueType.directive ? 2 : issue.isFlagged ? 1 : 0;
    const rule = rules[ruleIndex];
    const text = issue.message || `${rule.shortDescription.text}: "${issue.text}"`;
    const artifactLocation = getArtifactLocation(issue.uri, root);
    const locations = artifactLocation ? [{ physicalLocation: { artifactLocation, region: getRegion(issue) } }] : [];
    return { ruleId: rule.id, ruleIndex, level: 'warning', message: literalMessage(text), locations };
}
