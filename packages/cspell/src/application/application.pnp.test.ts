import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { LinterCliOptions } from '../options.js';
import { InMemoryReporter } from '../reporters/index.js';
import { createTempFolder } from '../test/test.helper.js';
import { asyncIterableToArray } from '../util/async.js';
import * as App from './application.js';

type Options = Pick<LinterCliOptions, 'config' | 'trustLevel'>;

/** Like the file Yarn writes, `setup` sets `process.versions.pnp`. It doesn't change how packages are found. */
const pnpFile = `exports.setup = () => { process.versions.pnp = '3'; };\n`;
const activatePnP = `import pnp from './.pnp.cjs'; pnp.setup();\n`;

const commands = {
    lint: (options: Options, reporter?: InMemoryReporter) => App.lint(['sample.txt'], options, reporter),
    checkText: (options: Options) => App.checkText(path.join(project, 'sample.txt'), options),
    trace: (options: Options) => asyncIterableToArray(App.trace(['foundword'], options)),
    suggestions: (options: Options) => asyncIterableToArray(App.suggestions(['foundword'], options)),
    listDictionaries: (options: Options) => App.listDictionaries(options),
};
const names = Object.keys(commands) as (keyof typeof commands)[];

let project: string;
let projectCount = 0;

beforeEach(async () => {
    vi.stubEnv('CSPELL_TRUST_LEVEL', undefined);
    // Each test has its own folder. A Plug'n'Play file is only loaded once in a process.
    project = await createTempFolder(import.meta.url, `project-${++projectCount}`);
    vi.spyOn(process, 'cwd').mockReturnValue(project);
    await writeFiles({
        '.pnp.cjs': pnpFile,
        'custom.pnp.cjs': pnpFile,
        'cspell.json': { words: ['foundword'] },
        'sample.txt': 'foundword unknownword\n',
        'specified/.pnp.cjs': pnpFile,
        'specified/pnp.json': { usePnP: true, words: ['foundword'] },
        'specified/activate.config.mjs': `${activatePnP}export default { words: ['foundword'] };\n`,
        'specified/import.json': { import: ['./activate.config.mjs'] },
        'specified/missing.json': { usePnP: true, import: ['package-that-does-not-exist/cspell.json'] },
        'specified/reporter.mjs': `${activatePnP}export function getReporter() { return {}; }\n`,
    });
});

afterEach(() => {
    delete process.versions.pnp;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

describe('a config that sets usePnP', () => {
    test.each`
        trustLevel   | settings                                          | active
        ${undefined} | ${{ usePnP: true }}                               | ${true}
        ${'full'}    | ${{ usePnP: true }}                               | ${true}
        ${'low'}     | ${{ usePnP: true }}                               | ${false}
        ${'zero'}    | ${{ usePnP: true }}                               | ${false}
        ${'full'}    | ${{ usePnP: true, pnpFiles: ['custom.pnp.cjs'] }} | ${true}
        ${'low'}     | ${{ usePnP: true, pnpFiles: ['custom.pnp.cjs'] }} | ${false}
        ${'zero'}    | ${{ usePnP: true, pnpFiles: ['custom.pnp.cjs'] }} | ${false}
    `('$trustLevel, found, with $settings: activates $active', async ({ trustLevel, settings, active }) => {
        await writeFiles({ 'cspell.json': { ...settings, words: ['foundword'] } });
        expect(await lint({ trustLevel })).toEqual({ issues: ['unknownword'], errors: [] });
        expect(isPnPActive()).toBe(active);
    });

    test.each`
        trustLevel | source                          | active
        ${'full'}  | ${'config'}                     | ${true}
        ${'low'}   | ${'config'}                     | ${false}
        ${'zero'}  | ${'config'}                     | ${false}
        ${'full'}  | ${'CSPELL_CONFIG_PATH'}         | ${true}
        ${'low'}   | ${'CSPELL_CONFIG_PATH'}         | ${false}
        ${'low'}   | ${'CSPELL_DEFAULT_CONFIG_PATH'} | ${false}
    `('$trustLevel, specified by $source: activates $active', async ({ trustLevel, source, active }) => {
        const options = await specifyConfig(source, 'specified/pnp.json');
        expect(await lint({ ...options, trustLevel })).toEqual({ issues: ['unknownword'], errors: [] });
        expect(isPnPActive()).toBe(active);
    });

    test.each(['low', 'zero'] as const)('%s: an import that is not found is an import error', async (trustLevel) => {
        const { errors } = await lint({ config: 'specified/missing.json', trustLevel });
        expect(errors).toEqual([expect.stringContaining('package-that-does-not-exist/cspell.json')]);
        expect(isPnPActive()).toBe(false);
    });
});

describe('code that activates PnP', () => {
    test.each`
        source                          | config
        ${'config'}                     | ${'specified/activate.config.mjs'}
        ${'config'}                     | ${'specified/import.json'}
        ${'CSPELL_CONFIG_PATH'}         | ${'specified/activate.config.mjs'}
        ${'CSPELL_DEFAULT_CONFIG_PATH'} | ${'specified/activate.config.mjs'}
    `('$config specified by $source: works at full, stops at low', async ({ source, config }) => {
        const options = await specifyConfig(source, config);
        const full = await lint({ ...options, trustLevel: 'full' });
        expect(full).toEqual({ issues: ['unknownword'], errors: [] });
        expect(isPnPActive()).toBe(true);

        // Start again. The config is imported again, because each request imports its own copy.
        delete process.versions.pnp;
        await expectStops('low', (reporter) => App.lint(['sample.txt'], { ...options, trustLevel: 'low' }, reporter));
        expect(isPnPActive()).toBe(true);
    });

    test.each(names)('%s stops at low when the specified config activates it', async (name) => {
        const config = path.join(project, 'specified/activate.config.mjs');
        await expectStops('low', (reporter) => commands[name]({ config, trustLevel: 'low' }, reporter));
    });

    test('a specified reporter: works at full, stops at low', async () => {
        const reporter = [path.join(project, 'specified/reporter.mjs')];
        expect((await lint({ reporter, trustLevel: 'full' })).errors).toEqual([]);
        expect(isPnPActive()).toBe(true);

        delete process.versions.pnp;
        // Node.js runs a reporter once, so use a copy.
        await fs.copyFile(reporter[0], path.join(project, 'specified/copy.mjs'));
        const options: LinterCliOptions = { reporter: [path.join(project, 'specified/copy.mjs')], trustLevel: 'low' };
        await expectStops('low', (reporter) => App.lint(['sample.txt'], options, reporter));
    });
});

describe('PnP is active when a request starts', () => {
    test.each(names)('%s works at full, and stops at low and zero', async (name) => {
        process.versions.pnp = '3';
        await expect(commands[name]({ trustLevel: 'full' }, new InMemoryReporter())).resolves.toBeDefined();
        await expectStops('low', (reporter) => commands[name]({ trustLevel: 'low' }, reporter));
        await expectStops('zero', (reporter) => commands[name]({ trustLevel: 'zero' }, reporter));
    });

    test('stops before a config is loaded', async () => {
        process.versions.pnp = '3';
        await writeFiles({ 'specified/run.config.mjs': 'globalThis.pnpTestRan = true;\nexport default {};\n' });
        const options: LinterCliOptions = { config: 'specified/run.config.mjs', trustLevel: 'low' };
        await expectStops('low', (reporter) => App.lint(['sample.txt'], options, reporter));
        expect(globalThis).not.toHaveProperty('pnpTestRan');
    });

    test.each(['low', 'zero'] as const)('%s: a call after one at full that activated it stops', async (trustLevel) => {
        const options: LinterCliOptions = { config: 'specified/pnp.json' };
        await lint({ ...options, trustLevel: 'full' });
        expect(isPnPActive()).toBe(true);
        await expectStops(trustLevel, (reporter) => App.lint(['sample.txt'], { trustLevel }, reporter));
    });

    test('CSPELL_TRUST_LEVEL sets the level', async () => {
        process.versions.pnp = '3';
        vi.stubEnv('CSPELL_TRUST_LEVEL', 'low');
        await expectStops('low', (reporter) => App.lint(['sample.txt'], {}, reporter));
    });
});

async function expectStops(level: string, run: (reporter: InMemoryReporter) => Promise<unknown>): Promise<void> {
    const reporter = new InMemoryReporter();
    await expect(run(reporter)).rejects.toThrow(
        `Yarn Plug'n'Play is active. It can't be used at the trust level "${level}".`,
    );
    expect(reporter.issues).toEqual([]);
}

async function lint(options: LinterCliOptions) {
    const reporter = new InMemoryReporter();
    await App.lint(['sample.txt'], { reporter: ['default'], ...options }, reporter);
    return {
        issues: reporter.issues.map((issue) => issue.text),
        errors: reporter.errors.map((error) => String(error)),
    };
}

/** Without a found config, `CSPELL_DEFAULT_CONFIG_PATH` is used. */
async function specifyConfig(source: string, file: string): Promise<LinterCliOptions> {
    const config = path.join(project, file);
    if (source === 'config') return { config };
    vi.stubEnv(source, config);
    if (source === 'CSPELL_DEFAULT_CONFIG_PATH') await fs.rm(path.join(project, 'cspell.json'));
    return { stopConfigSearchAt: [project] };
}

function isPnPActive(): boolean {
    return !!process.versions.pnp;
}

async function writeFiles(files: Record<string, string | object>): Promise<void> {
    for (const [name, content] of Object.entries(files)) {
        const file = path.join(project, name);
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, typeof content === 'string' ? content : JSON.stringify(content));
    }
}

// cspell:ignore unstub foundword unknownword
