import { writeFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

import type { Issue } from '@cspell/cspell-types';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';

import type { LinterCliOptions } from '../options.js';
import { InMemoryReporter } from '../reporters/index.js';
import { createTempFolder } from '../test/test.helper.js';
import { runLint } from './lint.js';
import { createLintRequest } from './LintRequest.js';

// cspell:ignore zqxfirst zqxsecond

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe.each(['metadata', 'content'] as const)('lint with a cache, strategy %s', (cacheStrategy) => {
    let root = '';
    let file = '';

    beforeEach(async () => {
        root = await createTempFolder(import.meta.url, cacheStrategy);
        file = path.join(root, 'doc.md');
    });

    afterAll(async () => {
        await fs.rm(root, { recursive: true, force: true });
    });

    async function lint(options?: LinterCliOptions, reporter = new InMemoryReporter()) {
        const config = path.join(root, 'cspell.json');
        const lintOptions = { root, config, cache: true, cacheStrategy, ...options };
        const result = await runLint(await createLintRequest(['doc.md'], lintOptions, reporter));
        return { ...result, words: reporter.issues.map((issue) => issue.text) };
    }

    async function writeConfig(settings: object) {
        await fs.writeFile(path.join(root, 'cspell.json'), JSON.stringify(settings));
    }

    test('reuses the result of a file that has not changed', async () => {
        await writeConfig({});
        await fs.writeFile(file, 'zqxfirst\n');

        expect(await lint()).toEqual(oc({ words: ['zqxfirst'], cachedFiles: 0 }));
        expect(await lint()).toEqual(oc({ words: ['zqxfirst'], cachedFiles: 1 }));
    });

    test('checks a changed file after a run with another option skipped it', async () => {
        await writeConfig({});
        await fs.writeFile(file, 'plain words\n');
        expect(await lint()).toEqual(oc({ words: [], cachedFiles: 0 }));

        await fs.writeFile(file, 'plain words zqxsecond\n');
        expect(await lint({ maxFileSize: '5B' })).toEqual(oc({ skippedFiles: 1 }));

        expect(await lint()).toEqual(oc({ words: ['zqxsecond'], cachedFiles: 0 }));
    });

    test('keeps skipping a file that grew past the size limit', async () => {
        await writeConfig({ maxFileSize: '20B' });
        await fs.writeFile(file, 'zqxfirst\n');
        expect(await lint()).toEqual(oc({ words: ['zqxfirst'], skippedFiles: 0 }));

        await fs.writeFile(file, 'plain words that are past the limit\n');
        expect(await lint()).toEqual(oc({ words: [], skippedFiles: 1 }));
        expect(await lint()).toEqual(oc({ words: [], skippedFiles: 1, cachedFiles: 0 }));
    });

    test('reuses the result of an unchanged file after a run with another option skipped it', async () => {
        await writeConfig({});
        await fs.writeFile(file, 'zqxfirst\n');
        await lint();
        expect(await lint({ maxFileSize: '5B' })).toEqual(oc({ skippedFiles: 1 }));

        expect(await lint()).toEqual(oc({ words: ['zqxfirst'], cachedFiles: 1 }));
    });

    test('checks a file again when it was edited during the check', async () => {
        await writeConfig({});
        await fs.writeFile(file, 'zqxfirst\n');

        const reporter = new EditOnIssueReporter(file, 'plain words zqxsecond\n');
        expect(await lint({}, reporter)).toEqual(oc({ words: ['zqxfirst'] }));
        expect(await fs.readFile(file, 'utf8')).toBe('plain words zqxsecond\n');

        expect(await lint()).toEqual(oc({ words: ['zqxsecond'], cachedFiles: 0 }));
    });
});

/**
 * Edits the file when an issue is reported: after the file was read, and before the cache is saved.
 */
class EditOnIssueReporter extends InMemoryReporter {
    constructor(
        readonly file: string,
        readonly newContent: string,
    ) {
        super();
    }

    override issue(issue: Issue): void {
        super.issue(issue);
        writeFileSync(this.file, this.newContent);
    }
}
