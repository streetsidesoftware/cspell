import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { resolve as r } from 'node:path';
import streamConsumers from 'node:stream/consumers';
import { pathToFileURL } from 'node:url';

import type { Issue, RunResult } from '@cspell/cspell-types';
import type { TestRoute } from '@internal/test-http-server';
import { startTestHttpServer } from '@internal/test-http-server';
import type { CheckTextInfo } from 'cspell-lib';
import { getDefaultConfigLoader } from 'cspell-lib';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';

import { console } from '../console.js';
import type { CSpellConfigFile, LinterCliOptions, LinterOptions, TraceOptions } from '../options.js';
import { InMemoryReporter } from '../reporters/index.js';
import { createTempFolder, pathPackageRoot, pathSamples } from '../test/test.helper.js';
import { asyncIterableToArray } from '../util/async.js';
import { ConfigReadError } from '../util/errors.js';
import * as App from './application.js';

const packageRoot = pathPackageRoot;
const samplesRoot = r(packageRoot, 'samples');
const fixturesRoot = r(packageRoot, 'fixtures');
const featuresRoot = r(fixturesRoot, 'features');
const tempRoot = r(packageRoot, 'temp');
const searchRoot = path.resolve(samplesRoot, 'config-search');

const sampleOptions = { root: samplesRoot };

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);
const ac = (...params: Parameters<typeof expect.arrayContaining>) => expect.arrayContaining(...params);

vi.mock('node:stream/consumers', () => ({ default: { text: vi.fn() } }));

const timeout = 10_000;

const testOptions = { timeout };

const j = path.join;

describe('Validate the Application', () => {
    afterEach(() => {
        vi.resetAllMocks();
    });

    test('Tests running the application', testOptions, async () => {
        const files = ['text.txt'];
        const options = sampleOptions;
        const reporter = new InMemoryReporter();
        const lint = App.lint(files, options, reporter);
        const result = await lint;
        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBe(0); // verbose is off, no info messages.
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(1);
        return;
    });

    test('Tests running the application verbose', testOptions, async () => {
        const files = ['text.txt'];
        const options = { ...sampleOptions, verbose: true };
        const reporter = new InMemoryReporter();
        const lint = App.lint(files, options, reporter);
        const consoleSpy = vi.spyOn(console.stderrChannel, 'write').mockImplementation(() => {});
        const result = await lint;
        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBe(0); // verbose is off, no info messages.
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(1);
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/^Elapsed Time: \d+\.\d\dms\n$/));
        return;
    });

    test('Tests running the application words only', testOptions, async () => {
        const files = ['text.txt'];
        const options = { ...sampleOptions, wordsOnly: true, unique: true };
        const reporter = new InMemoryReporter();
        const lint = App.lint(files, options, reporter);
        const result = await lint;
        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBe(0); // verbose is off, no info messages.
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(1);
        return;
    });

    test('Runs the application with stop config search at', testOptions, async () => {
        const files = ['index.txt'];

        const rootDir = j(searchRoot, 'stop-config-search', 'main');
        const stopSearchAt = j(searchRoot, 'stop-config-search');

        const options = {
            root: rootDir,
            stopConfigSearchAt: [stopSearchAt],
        };

        const reporter = new InMemoryReporter();
        const result = await App.lint(files, options, reporter);

        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBe(0); // verbose is off, no info messages.
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(1);
        expect(result.issues).toBe(0);
        return;
    });

    test('Stops config search at specified directory (no config found)', testOptions, async () => {
        const files = ['text.txt'];

        const rootDir = j(searchRoot, 'search-stop', 'src');
        const stopSearchAt = j(searchRoot, 'search-stop', 'src');

        const options = {
            root: rootDir,
            stopConfigSearchAt: [stopSearchAt],
            verbose: true,
            verboseLevel: 2,
        };

        const consoleSpy = vi.spyOn(console.stderrChannel, 'write').mockImplementation(() => {});
        const reporter = new InMemoryReporter();
        const result = await App.lint(files, options, reporter);

        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBeGreaterThan(0);
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(1);
        expect(result.issues).toBe(1);
        expect(reporter.log.some((line) => line.includes('Config Files Found') && line.includes('None found'))).toBe(
            true,
        );
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/^Elapsed Time: \d+\.\d\dms\n$/));
        return;
    });

    test('limits config lookup using stopConfigSearchAt for each project', testOptions, async () => {
        const files = ['word.md'];
        const rootDir = j(searchRoot, 'repo', 'apps', 'src');

        const stopApps = j(searchRoot, 'repo', 'apps');
        const stopLibs = j(searchRoot, 'repo', 'libs');
        const stopConfigSearchAt = [stopApps, stopLibs];

        const options = {
            root: rootDir,
            stopConfigSearchAt,
            verbose: true,
            verboseLevel: 2,
        };

        const consoleSpy = vi.spyOn(console.stderrChannel, 'write').mockImplementation(() => {});
        const reporter = new InMemoryReporter();
        const result = await App.lint(files, options, reporter);

        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBeGreaterThan(0);
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(1);
        expect(result.issues).toBe(1);
        expect(reporter.log.some((line) => line.includes('Config Files Found') && line.includes('None found'))).toBe(
            true,
        );

        expect(reporter.issues[0].text).toBe('baddword'); // cspell:disable-line
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/^Elapsed Time: \d+\.\d\dms\n$/));
        return;
    });

    test('a root that is not an existing folder is an error', testOptions, async () => {
        const options: LinterCliOptions = { root: j(searchRoot, 'missing-folder') };
        await expect(App.lint(['*.md'], options, new InMemoryReporter())).rejects.toThrow(
            'The root, specified with --root or CSPELL_ROOT, must be an existing folder.',
        );
    });

    describe('CSPELL_ROOT', () => {
        // cspell:ignore zqxsrc zqxvendor zqxoverride
        const globRoot = j(featuresRoot, 'glob-root');
        const config = j(globRoot, 'configs', 'cspell.json');

        afterEach(() => {
            vi.unstubAllEnvs(); // cspell:ignore unstub
        });

        function reportedWords(reporter: InMemoryReporter): string[] {
            return reporter.issues.map((issue) => issue.text).sort();
        }

        test('is the root when no root is specified', testOptions, async () => {
            vi.stubEnv('CSPELL_ROOT', j(globRoot, 'project'));
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { config }, reporter);
            expect(reportedWords(reporter)).toEqual(['zqxsrc', 'zqxvendor']);
        });

        test('is overridden by root', testOptions, async () => {
            vi.stubEnv('CSPELL_ROOT', j(globRoot, 'project'));
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { root: j(globRoot, 'configs', 'project'), config }, reporter);
            expect(reportedWords(reporter)).toEqual(['zqxsrc']);
        });

        test('must be an existing folder', testOptions, async () => {
            vi.stubEnv('CSPELL_ROOT', j(searchRoot, 'missing-folder'));
            await expect(App.lint(['*.md'], {}, new InMemoryReporter())).rejects.toThrow(
                'The root, specified with --root or CSPELL_ROOT, must be an existing folder.',
            );
        });

        test('is the root of check', testOptions, async () => {
            vi.stubEnv('CSPELL_ROOT', j(globRoot, 'project'));
            const checked = await App.checkText(j(globRoot, 'project', 'src', 'sample.md'), { config });
            // The override for `${root}/src/**` allows `zqxoverride`.
            expect(checkedWords(checked)).toEqual(['zqxsrc']);
        });

        test('check without it uses the current folder', testOptions, async () => {
            const checked = await App.checkText(j(globRoot, 'project', 'src', 'sample.md'), { config });
            expect(checkedWords(checked)).toEqual(['zqxoverride', 'zqxsrc']);
        });

        describe('is where the search for a config starts', () => {
            // cspell:ignore zqxproject zqxprojec
            const word = 'zqxproject';
            let file: string;

            beforeEach(async () => {
                const project = await createTempFolder(import.meta.url);
                file = path.join(project, 'sample.txt');
                await fs.writeFile(file, word);
                await fs.writeFile(
                    path.join(project, 'cspell.json'),
                    JSON.stringify({
                        words: [word],
                        dictionaryDefinitions: [{ name: 'project-dict', path: './sample.txt' }],
                        dictionaries: ['project-dict'],
                    }),
                );
                vi.stubEnv('CSPELL_ROOT', project);
            });

            test('checkText', testOptions, async () => {
                expect(checkedWords(await App.checkText(file, {}))).toEqual([]);
            });

            test('checkText with a config does not look in the root', testOptions, async () => {
                const configFolder = await createTempFolder(import.meta.url, 'config');
                const config = path.join(configFolder, 'cspell.json');
                await fs.writeFile(config, '{}');
                expect(checkedWords(await App.checkText(file, { config }))).toEqual([word]);
            });

            test('trace', testOptions, async () => {
                const [traced] = await asyncIterableToArray(App.trace([word], {}));
                expect(traced.filter((r) => r.found).map((r) => r.dictName)).toContain('project-dict');
            });

            test('suggestions', testOptions, async () => {
                const [found] = await asyncIterableToArray(App.suggestions(['zqxprojec'], {}));
                expect(found.suggestions.map((s) => s.word)).toContain(word);
            });

            test('listDictionaries', testOptions, async () => {
                const found = await App.listDictionaries({ enabled: true });
                expect(found.map((d) => d.name)).toContain('project-dict');
            });
        });

        function checkedWords(checked: CheckTextInfo): string[] {
            return checked.items
                .filter((item) => item.isError)
                .map((item) => item.text)
                .sort();
        }
    });

    describe('a configuration file without a version', () => {
        // cspell:ignore zqxgenerated
        const globRoot = j(featuresRoot, 'glob-root');
        const config = j(globRoot, 'configs', 'cspell.no-version.json');

        afterEach(() => {
            vi.unstubAllEnvs(); // cspell:ignore unstub
            vi.restoreAllMocks();
        });

        function reportedWords(reporter: InMemoryReporter): string[] {
            return reporter.issues.map((issue) => issue.text);
        }

        test('has the root as its glob root', testOptions, async () => {
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { root: j(globRoot, 'project'), config }, reporter);
            // `/generated/**` is relative to the root.
            expect(reportedWords(reporter)).not.toContain('zqxgenerated');
        });

        test('has the root as its glob root with CSPELL_ROOT', testOptions, async () => {
            vi.stubEnv('CSPELL_ROOT', j(globRoot, 'project'));
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { config }, reporter);
            // `/generated/**` is relative to the root.
            expect(reportedWords(reporter)).not.toContain('zqxgenerated');
        });

        test('makes globs relative to the config file with legacyGlobBehavior disabled', testOptions, async () => {
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { root: j(globRoot, 'project'), config, legacyGlobBehavior: false }, reporter);
            // `/generated/**` is relative to the config file.
            expect(reportedWords(reporter)).toContain('zqxgenerated');
        });

        test.each`
            legacyGlobBehavior | warns
            ${undefined}       | ${true}
            ${false}           | ${false}
        `(
            'reports the legacy glob behavior warning for the config file with legacyGlobBehavior $legacyGlobBehavior',
            testOptions,
            async ({ legacyGlobBehavior, warns }) => {
                const reporter = new InMemoryReporter();
                const warning = vi.spyOn(reporter, 'warning');
                const result = await App.lint(
                    ['**'],
                    { root: j(globRoot, 'project'), config, legacyGlobBehavior },
                    reporter,
                );
                const expected = [
                    [
                        expect.stringMatching(/The `--root` option causes globs[^]*File: .*cspell\.no-version\.json/),
                        expect.objectContaining({
                            code: 'legacy-glob-behavior',
                            globRoot: '.',
                            url: pathToFileURL(config),
                        }),
                    ],
                ];
                expect(warning.mock.calls).toEqual(warns ? expected : []);
                expect(result.errors).toBe(0);
            },
        );

        test('ignores CSPELL_GLOB_ROOT', testOptions, async () => {
            vi.stubEnv('CSPELL_GLOB_ROOT', j(globRoot, 'project'));
            vi.stubEnv('CSPELL_ROOT', j(globRoot, 'configs', 'project'));
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { config }, reporter);
            // `/generated/**` is relative to the root, `configs/project`, not to `CSPELL_GLOB_ROOT`.
            expect(reportedWords(reporter)).not.toContain('zqxgenerated');
        });

        test('--root and CSPELL_ROOT give the same result', testOptions, async () => {
            const root = j(globRoot, 'project');
            const byOption = new InMemoryReporter();
            await App.lint(['**'], { root, config }, byOption);
            vi.stubEnv('CSPELL_ROOT', root);
            const byVariable = new InMemoryReporter();
            await App.lint(['**'], { config }, byVariable);
            expect(reportedWords(byOption)).not.toContain('zqxgenerated');
            expect(reportedWords(byVariable)).toEqual(reportedWords(byOption));
        });

        test('a run without a root has no glob root', testOptions, async () => {
            const cwd = vi.spyOn(process, 'cwd').mockReturnValue(j(globRoot, 'project'));
            onTestFinished(() => cwd.mockRestore());
            const reporter = new InMemoryReporter();
            await App.lint(['**'], { config }, reporter);
            expect(reportedWords(reporter)).toContain('zqxgenerated');
        });

        test('each run has its own glob root when runs overlap', testOptions, async () => {
            const root = j(globRoot, 'project');
            const legacy = new InMemoryReporter();
            const current = new InMemoryReporter();
            await Promise.all([
                App.lint(['**'], { root, config }, legacy),
                App.lint(['**'], { root, config, legacyGlobBehavior: false }, current),
            ]);
            expect(reportedWords(legacy)).not.toContain('zqxgenerated');
            expect(reportedWords(current)).toContain('zqxgenerated');
        });
    });

    test.each`
        envSubstitution | files | errors
        ${undefined}    | ${1}  | ${0}
        ${true}         | ${1}  | ${0}
        ${false}        | ${0}  | ${1}
    `('lint with envSubstitution $envSubstitution', testOptions, async ({ envSubstitution, files, errors }) => {
        vi.stubEnv('CSPELL_TEST_DICT_DIR', 'dicts');
        onTestFinished(() => void vi.unstubAllEnvs());
        const options: LinterCliOptions = { root: j(featuresRoot, 'env-substitution'), envSubstitution };
        const result = await App.lint(['*.md'], options, new InMemoryReporter());
        expect(result).toEqual(expect.objectContaining({ files, errors, issues: 0 }));
    });

    test('a lint run does not change how a later command reads its config', testOptions, async () => {
        vi.stubEnv('CSPELL_TEST_DICT_DIR', 'dicts');
        onTestFinished(() => void vi.unstubAllEnvs());
        const root = j(featuresRoot, 'env-substitution');
        await App.lint(['*.md'], { root, envSubstitution: false }, new InMemoryReporter());
        const dictionaries = await App.listDictionaries({ config: j(root, 'cspell.json') });
        expect(dictionaries).toContainEqual(oc({ name: 'env-words', path: j(root, 'dicts', 'words.txt') }));
    });

    test('each lint run reads the config files again', testOptions, async () => {
        const root = await createTempFolder(import.meta.url, 'changed-config');
        await fs.mkdir(j(root, 'nested'));
        await fs.writeFile(j(root, 'nested/sample.txt'), 'zqxroot zqxnested\n');

        async function lintWith(rootWords: string[], nestedWords: string[]) {
            await fs.writeFile(j(root, 'cspell.json'), JSON.stringify({ words: rootWords }));
            await fs.writeFile(j(root, 'nested/cspell.json'), JSON.stringify({ words: nestedWords }));
            const reporter = new InMemoryReporter();
            await App.lint(['**/*.txt'], { root }, reporter);
            return reporter.issues.map((issue) => issue.text);
        }

        expect(await lintWith(['zqxroot'], [])).toEqual(['zqxnested']);
        expect(await lintWith([], ['zqxnested'])).toEqual(['zqxroot']);
    });

    test.each`
        secondRoot  | comment
        ${''}       | ${'with the same root'}
        ${'nested'} | ${'with another root'}
    `('each lint run imports a JavaScript config again $comment', testOptions, async ({ secondRoot }) => {
        const root = await createTempFolder(import.meta.url, 'changed-js-config', secondRoot || 'same');
        const config = j(root, 'cspell.config.mjs');
        await fs.mkdir(j(root, 'nested'));
        await fs.writeFile(j(root, 'nested/sample.txt'), 'zqxroot zqxnested\n');

        async function lintWith(words: string[], root: string) {
            await fs.writeFile(config, `export default ${JSON.stringify({ words })};\n`);
            const reporter = new InMemoryReporter();
            await App.lint(['**/*.txt'], { root, config }, reporter);
            return reporter.issues.map((issue) => issue.text);
        }

        expect(await lintWith(['zqxroot'], root)).toEqual(['zqxnested']);
        expect(await lintWith(['zqxnested'], j(root, secondRoot))).toEqual(['zqxroot']);
    });

    test('each lint run reads again which files to skip', testOptions, async () => {
        const root = await createTempFolder(import.meta.url, 'changed-ignore-paths');
        await fs.mkdir(j(root, 'nested'));
        await fs.writeFile(j(root, 'cspell.json'), '{}');
        await fs.writeFile(j(root, 'nested/sample.txt'), 'zqxnested\n');

        async function lintWith(ignorePaths: string[]) {
            await fs.writeFile(j(root, 'nested/cspell.json'), JSON.stringify({ ignorePaths }));
            return App.lint(['**/*.txt'], { root }, new InMemoryReporter());
        }

        expect(await lintWith(['*.txt'])).toEqual(oc({ files: 1, skippedFiles: 1, issues: 0 }));
        expect(await lintWith([])).toEqual(oc({ files: 1, skippedFiles: 0, issues: 1 }));
    });

    test('a stop that is not an existing folder is an error', testOptions, async () => {
        const options: LinterCliOptions = { root: searchRoot, stopConfigSearchAt: [j(searchRoot, 'missing-folder')] };
        await expect(App.lint(['*.md'], options, new InMemoryReporter())).rejects.toThrow(
            'Each --stop-config-search-at path must be an existing folder.',
        );
    });

    test('the root and a stop match in another letter case', testOptions, async ({ skip }) => {
        const root = j(searchRoot, 'SPECIFIED-config');
        skip(!existsSync(root), 'the file system matches letter case');
        const options: LinterCliOptions = {
            root,
            config: j(searchRoot, 'specified-config', 'cspell.ci.json'),
            stopConfigSearchAt: [j(searchRoot, 'Specified-Config')],
            report: 'flagged',
        };
        const reporter = new InMemoryReporter();
        const result = await App.lint(['src/a.md'], options, reporter);
        expect(reporter.errors).toEqual([]);
        expect(result).toEqual(oc({ files: 1 }));
        expect(reporter.issues.map((issue) => issue.text).sort()).toEqual(['ciword', 'rootword']);
    });

    test.each`
        order                  | expected
        ${'file, then object'} | ${['baseword', 'ciword', 'closeword', 'fooword', 'rootword']}
        ${'object, then file'} | ${['baseword', 'ciword', 'closeword', 'colour', 'fooword', 'rootword']}
    `('a list of config files merges in order: $order', testOptions, async ({ order, expected }) => {
        const root = j(searchRoot, 'multiple-configs');
        const base = j(root, 'cspell.base.json');
        const ci: CSpellConfigFile = {
            url: pathToFileURL(j(root, 'ci/cspell.ci.json')),
            settings: { language: 'en-GB', flagWords: ['ciword'] },
        };
        const config = order === 'file, then object' ? [base, ci] : [ci, base];
        const reporter = new InMemoryReporter();
        const result = await App.lint(['src/text.md'], { root, config }, reporter);
        expect(reporter.errors).toEqual([]);
        expect(result).toEqual(oc({ files: 1 }));
        expect(reporter.issues.map((issue) => issue.text).sort()).toEqual(expected);
    });

    test('Tests running the application with no config search', testOptions, async () => {
        const files = ['**/*.txt'];
        const config = j(searchRoot, 'cspell.temp.json');
        const searchOptions = { root: searchRoot };
        const options = { ...searchOptions, config, configSearch: false };
        const reporter = new InMemoryReporter();
        const lint = App.lint(files, options, reporter);
        const result = await lint;

        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBe(0); // verbose is off, no info messages.
        expect(reporter.debugCount).toBe(0);
        expect(reporter.runResult).toEqual(result);
        expect(result.files).toBe(3);
        expect(result.issues).toBe(3);
        return;
    });

    test('Tests running the trace command', testOptions, async () => {
        const result = await trace(['apple'], {});
        expect(result.length).toBeGreaterThan(2);

        const foundIn = result.filter((r) => r.found);
        expect(foundIn).toContainEqual(
            expect.objectContaining({
                dictName: 'en_us',
                dictSource: expect.stringMatching(/en_US.(trie|btrie).gz/),
            }),
        );
        expect(foundIn.map((d) => d.dictName)).toEqual(expect.arrayContaining(['en-gb', 'en_us', 'companies']));
    });

    test('Tests running the trace command with blocked dictionary', testOptions, async () => {
        const result = await trace(['apple'], { dictionary: ['!en_us'] });
        expect(result.length).toBeGreaterThan(2);

        const foundIn = result.filter((r) => r.found);
        expect(foundIn).toContainEqual(
            expect.objectContaining({
                dictName: 'en_us',
                dictActive: false,
                dictBlocked: true,
                dictSource: expect.stringMatching(/en_US.(trie|btrie).gz/),
            }),
        );
        expect(foundIn.map((d) => d.dictName)).toEqual(expect.arrayContaining(['en-gb', 'en_us', 'companies']));
    });

    test('Tests running the trace command with missing dictionary', testOptions, async () => {
        const result = await trace(['apple'], { config: 'samples/cspell-missing-dict.json' });
        expect(result.length).toBeGreaterThan(2);
        expect(result).toContainEqual(
            expect.objectContaining({
                dictName: 'missing-dictionary',
                dictSource: expect.stringContaining('missing.txt'),
            }),
        );
        const errors = result.filter((r) => r.errors).map((r) => r.errors);
        expect(errors).toContainEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    message: expect.stringContaining('failed to load'),
                }),
            ]),
        );
    });

    test('Tests checkText', testOptions, async () => {
        const result = await App.checkText('samples/latex/sample2.tex', {});
        expect(result.items.length).toBeGreaterThan(50);
        expect(result.items.map((i) => i.text).join('')).toBe(result.text);
    });

    test('running the application from stdin', testOptions, async () => {
        const files = ['stdin'];
        const options = {
            ...sampleOptions,
            wordsOnly: true,
            unique: true,
            debug: true,
            verbose: true,
            verboseLevel: 2,
        };
        const reporter = new InMemoryReporter();

        // cspell:ignore texxt
        const text = `
                This is some texxt to test out reding from stdin.
                cspell:ignore badspellingintext
                We can ignore values within the text: badspellingintext
            `;
        vi.mocked(streamConsumers.text).mockImplementation(async () => text);
        const consoleSpy = vi.spyOn(console.stderrChannel, 'write').mockImplementation(() => {});

        const lint = App.lint(files, options, reporter);
        const result = await lint;
        expect(result.files).toBe(1);
        expect(reporter.errorCount).toBe(0);
        expect(reporter.infoCount).toBeGreaterThan(0);
        expect(reporter.debugCount).toBeGreaterThan(0);
        expect(reporter.issues.map((i) => i.text)).toEqual(['texxt']);
        expect(reporter.runResult).toEqual(result);
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/^Elapsed Time: \d+\.\d\dms\n$/));
    });
});

async function trace(words: string[], options: TraceOptions) {
    const results = await asyncIterableToArray(App.trace(words, options));
    return results.flat();
}

describe('Validate createInit', () => {
    test('createInit', async () => {
        async function worked() {
            try {
                await App.createInit({ output: 'temp/', format: 'yaml', locale: 'en-GB' });
            } catch {
                return false;
            }
            return true;
        }
        expect(await worked()).toBe(true);
    });
});

describe('checkText finds its config the way lint does', () => {
    const root = j(searchRoot, 'config-layers');
    const file = 'sub/text.md';

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs(); // cspell:ignore unstub
    });

    test.each`
        when                                     | config                     | envConfig            | expected
        ${'no config is specified'}              | ${undefined}               | ${undefined}         | ${['envword', 'specifiedword']}
        ${'a config is specified'}               | ${'cspell.specified.json'} | ${undefined}         | ${['envword', 'rootword']}
        ${'CSPELL_CONFIG_PATH is set'}           | ${undefined}               | ${'cspell.env.json'} | ${['rootword', 'specifiedword']}
        ${'both are set'}                        | ${'cspell.specified.json'} | ${'cspell.env.json'} | ${['envword', 'rootword']}
        ${'CSPELL_CONFIG_PATH is set but empty'} | ${undefined}               | ${''}                | ${['envword', 'specifiedword']}
    `('when $when', testOptions, async ({ config, envConfig, expected }) => {
        vi.spyOn(process, 'cwd').mockReturnValue(root);
        if (envConfig !== undefined) {
            vi.stubEnv('CSPELL_CONFIG_PATH', envConfig && j(root, envConfig));
        }
        const options = config ? { config: j(root, config) } : {};

        const reporter = new InMemoryReporter();
        await App.lint([file], { ...options, root }, reporter);
        const checked = await App.checkText(j(root, file), options);

        const lintWords = reporter.issues.map((issue) => issue.text).sort();
        const checkWords = checked.items
            .filter((item) => item.isError)
            .map((item) => item.text)
            .sort();
        expect(lintWords).toEqual(expected);
        expect(checkWords).toEqual(expected);
    });
});

describe('each API call loads the config files itself', () => {
    const apiCalls = {
        trace: async (config: string) => (await trace(['zqxword'], { config })).some((r) => r.found),
        suggestions: async (config: string) => {
            const results = await asyncIterableToArray(App.suggestions(['zqxwor'], { config }));
            return results.some((r) => r.suggestions.some((s) => s.word === 'zqxword'));
        },
        checkText: async (config: string) => {
            const file = j(path.dirname(config), 'text.txt');
            await fs.writeFile(file, 'zqxword\n');
            return !(await App.checkText(file, { config })).items.some((item) => item.isError);
        },
        listDictionaries: async (config: string) =>
            (await App.listDictionaries({ config })).some((dict) => dict.name === '[words]'),
    };
    const names = Object.keys(apiCalls) as (keyof typeof apiCalls)[];

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test.each(names)('%s reads a changed config again', testOptions, async (name) => {
        const root = await createTempFolder(import.meta.url, 'changed-config-' + name);
        const config = j(root, 'cspell.json');

        await fs.writeFile(config, JSON.stringify({ words: ['zqxword'] }));
        expect(await apiCalls[name](config)).toBe(true);
        await fs.writeFile(config, JSON.stringify({ words: [] }));
        expect(await apiCalls[name](config)).toBe(false);
    });

    test.each(names)('%s does not use the default config loader', testOptions, async (name) => {
        const root = await createTempFolder(import.meta.url, 'own-loader-' + name);
        const config = j(root, 'cspell.json');
        await fs.writeFile(config, JSON.stringify({ words: ['zqxword'] }));
        const defaultLoader = getDefaultConfigLoader();
        const readConfigFile = vi.spyOn(defaultLoader, 'readConfigFile');
        const getGlobalSettings = vi.spyOn(defaultLoader, 'getGlobalSettingsAsync');
        const getDefaultSettings = vi.spyOn(defaultLoader, 'getDefaultSettings');

        expect(await apiCalls[name](config)).toBe(true);
        expect(readConfigFile).not.toHaveBeenCalled();
        expect(getGlobalSettings).not.toHaveBeenCalled();
        expect(getDefaultSettings).not.toHaveBeenCalled();
    });
});

describe('config files that cannot be read', () => {
    const missingConfig = r(samplesRoot, 'missing.json');
    const importErrorConfig = r(fixturesRoot, 'import/import-errors/missing-import.yaml');
    const goodConfig = r(searchRoot, 'multiple-configs/cspell.base.json');
    const searchedImportError = r(fixturesRoot, 'import/searched-import-error');
    const textFile = r(samplesRoot, 'text.txt');

    const apiCalls = {
        checkText: (options: TraceOptions) => App.checkText(textFile, options),
        trace: (options: TraceOptions) => asyncIterableToArray(App.trace(['hello'], options)),
        suggestions: (options: TraceOptions) => asyncIterableToArray(App.suggestions(['hello'], options)),
        listDictionaries: (options: TraceOptions) => App.listDictionaries(options),
    };

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs(); // cspell:ignore unstub
    });

    test.each(Object.keys(apiCalls) as (keyof typeof apiCalls)[])(
        '%s reports each config file it cannot read',
        async (name) => {
            const config = [missingConfig, goodConfig, importErrorConfig];
            const result = apiCalls[name]({ config });
            await expect(result).rejects.toBeInstanceOf(ConfigReadError);
            await expect(result).rejects.toHaveProperty('errors', [
                oc({ message: expect.stringContaining(missingConfig) }),
                oc({ message: expect.stringContaining('missing.config.yaml') }),
            ]);
        },
    );

    test.each(Object.keys(apiCalls) as (keyof typeof apiCalls)[])('%s reports CSPELL_CONFIG_PATH', async (name) => {
        vi.stubEnv('CSPELL_CONFIG_PATH', missingConfig);
        const result = apiCalls[name]({});
        await expect(result).rejects.toThrow(`Failed to read config file: "${missingConfig}"`);
    });

    test.each(Object.keys(apiCalls) as (keyof typeof apiCalls)[])(
        '%s reports a broken config found by searching',
        async (name) => {
            vi.spyOn(process, 'cwd').mockReturnValue(searchedImportError);
            const result = apiCalls[name]({});
            await expect(result).rejects.toBeInstanceOf(ConfigReadError);
            await expect(result).rejects.toHaveProperty('errors', [
                oc({ message: expect.stringContaining('missing.json') }),
            ]);
        },
    );

    test.each(Object.keys(apiCalls) as (keyof typeof apiCalls)[])('%s reads a good --config', async (name) => {
        await expect(apiCalls[name]({ config: [goodConfig] })).resolves.toBeDefined();
    });

    test('checkText rejects when the config file next to the file is broken', async () => {
        const result = App.checkText(r('fixtures/import/searched-import-error/README.md'), { config: [goodConfig] });
        await expect(result).rejects.toBeInstanceOf(ConfigReadError);
    });

    test('checkText reads the config before the file', async () => {
        const result = App.checkText(r(samplesRoot, 'missing.txt'), { config: [missingConfig] });
        await expect(result).rejects.toBeInstanceOf(ConfigReadError);
    });
});

describe('Application, Validate Samples', () => {
    function iMap(issue: string | Partial<Issue>): Partial<Issue> {
        return expect.objectContaining(typeof issue === 'string' ? { text: issue } : issue);
    }

    sampleTests().map((sample) =>
        test(`Test file: "${sample.file}"`, async () => {
            const reporter = new InMemoryReporter();
            const root = path.resolve(path.dirname(sample.file));
            const { file, issues, options: sampleOptions = {} } = sample;
            const options = {
                root,
                ...sampleOptions,
            };

            const result = await App.lint([path.resolve(file)], options, reporter);
            expect(result.files).toBe(1);
            expect(reporter.issues).toEqual(issues.map(iMap));
            expect(result.issues).toBe(issues.length);
            expect(reporter.runResult).toEqual(result);
        }),
    );
});

describe('Linter File Caching', () => {
    function fr(path: string) {
        return r(featuresRoot, path);
    }

    interface Run {
        fileGlobs: string[];
        options: LinterOptions;
        expected: Partial<RunResult>;
    }

    interface TestCase {
        runs: Run[];
        root: string;
    }

    function run(fileGlobs: string[], options: LinterOptions, expected: Partial<RunResult>): Run {
        return { fileGlobs, options, expected };
    }

    function fc(files: number, cachedFiles: number): Partial<RunResult> {
        return { files, cachedFiles };
    }

    const NoCache: LinterOptions = { cache: false };
    const Config: LinterOptions = { cacheFormat: 'legacy' };
    const WithCacheL: LinterOptions = { cache: true, cacheStrategy: 'content', cacheFormat: 'legacy' };
    const WithCache: LinterOptions = { cache: true, cacheStrategy: 'content', cacheFormat: 'universal' };
    // const WithCacheUniversal: LinterOptions = { cache: true, cacheStrategy: 'metadata' };
    const WithCacheResetL: LinterOptions = {
        cache: true,
        cacheStrategy: 'content',
        cacheReset: true,
        cacheFormat: 'legacy',
    };
    const WithCacheReset: LinterOptions = {
        ...WithCacheResetL,
        cacheFormat: 'universal',
    };
    const CacheMetadata: LinterOptions = { cache: true, cacheStrategy: 'metadata', cacheFormat: 'legacy' };

    test.each`
        runs                                                                                                                              | root            | comment
        ${[run([], Config, fc(0, 0)), run([], Config, fc(0, 0))]}                                                                         | ${packageRoot}  | ${'No files'}
        ${[run(['*.md'], Config, fc(1, 0)), run(['*.md'], Config, fc(1, 1))]}                                                             | ${fr('cached')} | ${'Config based caching'}
        ${[run(['*.md'], NoCache, fc(1, 0)), run(['*.md'], WithCacheL, fc(1, 0)), run(['*.md'], WithCacheL, fc(1, 1))]}                   | ${fr('cached')} | ${'Single .md file not cached then cached, result is not cached.'}
        ${[run(['*.md'], WithCacheL, fc(1, 0)), run(['*.md'], WithCacheL, fc(1, 1)), run(['*.md'], WithCacheL, fc(1, 1))]}                | ${fr('cached')} | ${'Single .md file cached three runs'}
        ${[run(['*.md'], WithCacheL, fc(1, 0)), run(['*.{md,ts}'], WithCacheL, fc(2, 1)), run(['*.{md,ts}'], CacheMetadata, fc(2, 0))]}   | ${fr('cached')} | ${'with cache rebuild'}
        ${[run(['*.md'], WithCacheL, fc(1, 0)), run(['*.{md,ts}'], WithCacheL, fc(2, 1)), run(['*.{md,ts}'], WithCacheL, fc(2, 2))]}      | ${fr('cached')} | ${'cached changing glob three runs L WWW'}
        ${[run(['*.md'], WithCacheL, fc(1, 0)), run(['*.{md,ts}'], WithCacheL, fc(2, 1)), run(['*.{md,ts}'], WithCacheResetL, fc(2, 0))]} | ${fr('cached')} | ${'cached changing glob three runs L WWR'}
        ${[run(['*.md'], WithCacheL, fc(1, 0)), run(['*.{md,ts}'], WithCacheResetL, fc(2, 0)), run(['*.{md,ts}'], WithCacheL, fc(2, 2))]} | ${fr('cached')} | ${'cached changing glob three runs L WRW'}
        ${[run(['*.md'], WithCache, fc(1, 0)), run(['*.{md,ts}'], WithCache, fc(2, 1)), run(['*.{md,ts}'], WithCache, fc(2, 2))]}         | ${fr('cached')} | ${'cached changing glob three runs U WWW'}
        ${[run(['*.md'], WithCache, fc(1, 0)), run(['*.{md,ts}'], WithCache, fc(2, 1)), run(['*.{md,ts}'], WithCacheReset, fc(2, 0))]}    | ${fr('cached')} | ${'cached changing glob three runs U WWR'}
        ${[run(['*.md'], WithCache, fc(1, 0)), run(['*.{md,ts}'], WithCacheReset, fc(2, 0)), run(['*.{md,ts}'], WithCache, fc(2, 2))]}    | ${fr('cached')} | ${'cached changing glob three runs U WRW'}
    `('lint caching with $root $comment', async ({ runs, root }: TestCase) => {
        const reporter = new InMemoryReporter();
        const cacheLocation = tempLocation('.cspellcache');
        await fs.rm(cacheLocation, { recursive: true }).catch(() => undefined);

        let r = 0;

        for (const run of runs) {
            ++r;
            const { fileGlobs, options, expected } = run;
            const useOptions = { ...options, cacheLocation };
            useOptions.root = root;
            const result = await App.lint(fileGlobs, useOptions, reporter);
            expect(reporter.errors).toEqual([]);
            expect(result, `run #${r}`).toEqual(oc(expected));
        }
    });

    test('cached results follow the command-line options', async () => {
        const reporter = new InMemoryReporter();
        const cacheLocation = tempLocation('.cspellcache-options');
        await fs.rm(cacheLocation, { recursive: true }).catch(() => undefined);
        const root = fr('cached-options');

        const runs: [LinterCliOptions, Partial<RunResult>][] = [
            [{}, { cachedFiles: 0, issues: 1 }],
            [{}, { cachedFiles: 1, issues: 1 }],
            [{ report: 'flagged' }, { cachedFiles: 0, issues: 0 }],
            [{ report: 'flagged' }, { cachedFiles: 1, issues: 0 }],
            [{}, { cachedFiles: 0, issues: 1 }],
            [{ languageId: 'markdown' }, { cachedFiles: 0, issues: 0 }],
            [{ languageId: 'markdown' }, { cachedFiles: 1, issues: 0 }],
            [{}, { cachedFiles: 0, issues: 1 }],
            [{ showSuggestions: true }, { cachedFiles: 0, issues: 1 }],
            [{ validateDirectives: true }, { cachedFiles: 0, issues: 1 }],
            [{ trustLevel: 'low' }, { cachedFiles: 0, issues: 1 }],
            [{ trustLevel: 'low' }, { cachedFiles: 1, issues: 1 }],
            [{ trustLevel: 'zero' }, { cachedFiles: 0, issues: 1 }],
        ];

        let r = 0;
        for (const [options, expected] of runs) {
            ++r;
            const result = await App.lint(['*.txt'], { ...WithCache, ...options, cacheLocation, root }, reporter);
            expect(reporter.errors).toEqual([]);
            expect(result, `run #${r} ${JSON.stringify(options)}`).toEqual(oc({ files: 1, ...expected }));
        }
    });

    test('cached results follow the specified config', async () => {
        const cacheLocation = tempLocation('.cspellcache-specified');
        await fs.rm(cacheLocation, { recursive: true }).catch(() => undefined);
        const root = path.join(searchRoot, 'specified-config');
        const ci: LinterCliOptions = { config: path.join(root, 'cspell.ci.json') };
        const options: LinterCliOptions = { ...WithCache, cacheLocation, root, report: 'flagged' };

        const runs: [LinterCliOptions, Partial<RunResult>, string][] = [
            [{}, { cachedFiles: 0 }, 'rootword'],
            [{}, { cachedFiles: 1 }, 'rootword'],
            [ci, { cachedFiles: 0 }, 'ciword'],
            [ci, { cachedFiles: 1 }, 'ciword'],
            [{}, { cachedFiles: 0 }, 'rootword'],
        ];

        let r = 0;
        for (const [runOptions, expected, word] of runs) {
            ++r;
            const reporter = new InMemoryReporter();
            const result = await App.lint(['src/a.md'], { ...options, ...runOptions }, reporter);
            expect(reporter.errors).toEqual([]);
            expect(result, `run #${r} ${JSON.stringify(runOptions)}`).toEqual(oc({ files: 1, issues: 1, ...expected }));
            expect(reporter.issues.map((issue) => issue.text)).toEqual([word]);
        }
    });

    test('cached results follow whether the run searches for config files', async () => {
        const cacheLocation = tempLocation('.cspellcache-no-search');
        await fs.rm(cacheLocation, { recursive: true }).catch(() => undefined);
        const root = path.join(searchRoot, 'specified-config');
        const noSearch: LinterCliOptions = { configSearch: false };
        const search: LinterCliOptions = { configSearch: true };
        const options: LinterCliOptions = { ...WithCache, cacheLocation, root, report: 'flagged' };

        const runs: [LinterCliOptions, Partial<RunResult>, string[]][] = [
            [{}, { cachedFiles: 0 }, ['rootword', 'nestedword']],
            [{}, { cachedFiles: 1 }, ['rootword', 'nestedword']],
            [noSearch, { cachedFiles: 0 }, ['rootword']],
            [noSearch, { cachedFiles: 1 }, ['rootword']],
            [{}, { cachedFiles: 0 }, ['rootword', 'nestedword']],
            [search, { cachedFiles: 1 }, ['rootword', 'nestedword']],
        ];

        let r = 0;
        for (const [runOptions, expected, words] of runs) {
            ++r;
            const reporter = new InMemoryReporter();
            const result = await App.lint(['packages/nested/c.md'], { ...options, ...runOptions }, reporter);
            expect(reporter.errors).toEqual([]);
            expect(result, `run #${r} ${JSON.stringify(runOptions)}`).toEqual(
                oc({ files: 1, issues: words.length, ...expected }),
            );
            expect(reporter.issues.map((issue) => issue.text)).toEqual(words);
        }
    });

    const skipped = undefined;

    test.each`
        flag                                     | file             | plain              | withFlag
        ${{ dictionary: ['extra-words'] }}       | ${'notes.md'}    | ${['zzextraword']} | ${[]}
        ${{ dictionary: ['!team-words'] }}       | ${'notes.md'}    | ${['zzextraword']} | ${['zzextraword', 'zzteamword']}
        ${{ disableDictionary: ['team-words'] }} | ${'notes.md'}    | ${['zzextraword']} | ${['zzextraword', 'zzteamword']}
        ${{ defaultConfiguration: false }}       | ${'notes.md'}    | ${['zzextraword']} | ${['hello', 'zzextraword']}
        ${{ maxFileSize: '1B' }}                 | ${'notes.md'}    | ${['zzextraword']} | ${skipped}
        ${{ forceCheck: true }}                  | ${'disabled.md'} | ${skipped}         | ${['zzextraword']}
    `('cached results follow the command-line flag $flag', async ({ flag, file, plain, withFlag }) => {
        const cacheLocation = tempLocation('.cspellcache-flags');
        await fs.rm(cacheLocation, { recursive: true }).catch(() => undefined);
        const options: LinterCliOptions = { ...WithCache, cacheLocation, root: fr('cached-flags'), file: [file] };
        // Only a checked file is cached. When the flag skips the file, the first run's entry is still there.
        const flagChecksFile = withFlag !== skipped;
        const plainChecksFile = plain !== skipped;

        const runs: [LinterCliOptions, string[] | undefined, number][] = [
            [{}, plain, 0],
            [flag, withFlag, 0],
            [flag, withFlag, flagChecksFile ? 1 : 0],
            [{}, plain, plainChecksFile && !flagChecksFile ? 1 : 0],
        ];

        let r = 0;
        for (const [runOptions, words, cachedFiles] of runs) {
            ++r;
            const reporter = new InMemoryReporter();
            const result = await App.lint([], { ...options, ...runOptions }, reporter);
            const expected = words ? { issues: words.length } : { skippedFiles: 1 };
            expect(reporter.errors).toEqual([]);
            expect(result, `run #${r} ${JSON.stringify(runOptions)}`).toEqual(
                oc({ files: 1, cachedFiles, ...expected }),
            );
            expect(reporter.issues.map((issue) => issue.text)).toEqual(words ?? []);
        }
    });

    test('`defaultConfiguration` does not carry over to the next run', async () => {
        const root = fr('cached-flags');
        const options: LinterCliOptions = { root, config: path.join(root, 'cspell.json'), file: ['notes.md'] };

        const words: string[][] = [];
        for (const runOptions of [{ defaultConfiguration: false }, {}]) {
            const reporter = new InMemoryReporter();
            await App.lint([], { ...options, ...runOptions }, reporter);
            words.push(reporter.issues.map((issue) => issue.text));
        }

        expect(words).toEqual([['hello', 'zzextraword'], ['zzextraword']]);
    });

    test('cached results follow the stop folders', async () => {
        const reporter = new InMemoryReporter();
        const cacheLocation = tempLocation('.cspellcache-stops');
        await fs.rm(cacheLocation, { recursive: true }).catch(() => undefined);
        const root = path.join(searchRoot, 'stop-above', 'project');
        const stop: LinterCliOptions = { stopConfigSearchAt: [root] };

        const runs: [LinterCliOptions, Partial<RunResult>][] = [
            [{}, { cachedFiles: 0, issues: 0 }],
            [{}, { cachedFiles: 1, issues: 0 }],
            [stop, { cachedFiles: 0, issues: 1 }],
            [stop, { cachedFiles: 1, issues: 1 }],
            [{}, { cachedFiles: 0, issues: 0 }],
        ];

        let r = 0;
        for (const [options, expected] of runs) {
            ++r;
            const result = await App.lint(['notes.md'], { ...WithCache, ...options, cacheLocation, root }, reporter);
            expect(reporter.errors).toEqual([]);
            expect(result, `run #${r} ${JSON.stringify(options)}`).toEqual(oc({ files: 1, ...expected }));
        }
    });

    test('cached issues are reported at the folder the cache was moved to', async () => {
        const dirA = tempLocation('a');
        const dirB = tempLocation('b');
        await fs.cp(fr('cached-options'), dirA, { recursive: true });
        const options = (root: string): LinterOptions => ({
            ...WithCache,
            root,
            cacheLocation: r(root, '.cspellcache'),
        });

        const reporterA = new InMemoryReporter();
        const resultA = await App.lint(['*.txt'], options(dirA), reporterA);
        expect(resultA).toEqual(oc({ files: 1, cachedFiles: 0, issues: 1 }));
        expect(reporterA.issues.map((issue) => issue.uri)).toEqual([pathToFileURL(r(dirA, 'notes.txt')).href]);
        const cacheText = await fs.readFile(r(dirA, '.cspellcache'), 'utf8');
        expect(cacheText).not.toContain(dirA.split(path.sep).join('/'));

        await fs.cp(dirA, dirB, { recursive: true });

        const reporterB = new InMemoryReporter();
        const resultB = await App.lint(['*.txt'], options(dirB), reporterB);
        expect(resultB).toEqual(oc({ files: 1, cachedFiles: 1, issues: 1 }));
        expect(reporterB.issues.map((issue) => issue.uri)).toEqual([pathToFileURL(r(dirB, 'notes.txt')).href]);
    });

    test('cached results follow the remote config', async () => {
        const routes: Record<string, TestRoute> = {
            '/cspell-ext.json': {
                headers: { etag: '"config"' },
                body: JSON.stringify({
                    dictionaryDefinitions: [{ name: 'remote-words', path: './words.txt' }],
                    dictionaries: ['remote-words'],
                }),
            },
            '/words.txt': { headers: { etag: '"words"' }, body: 'flurble\n' },
        };
        await using server = await startTestHttpServer(routes);
        const root = await createTempFolder(import.meta.url, 'remote-config');
        await fs.writeFile(r(root, 'cspell.json'), JSON.stringify({ import: [server.url('/cspell-ext.json').href] }));
        await fs.writeFile(r(root, 'code.ts'), '// flurble\n');
        await fs.writeFile(r(root, 'README.md'), 'flurble\n');

        const options = { ...WithCache, root, cacheLocation: r(root, '.cspellcache') };
        const reporter = new InMemoryReporter();

        expect(await lint('*.ts')).toEqual(oc({ files: 1, cachedFiles: 0, issues: 0 }));
        expect(await lint('*.{md,ts}')).toEqual(oc({ files: 2, cachedFiles: 1, issues: 0 }));
        expect(await lint('*.{md,ts}')).toEqual(oc({ files: 2, cachedFiles: 2, issues: 0 }));

        routes['/cspell-ext.json'].headers = { etag: '"changed"' };
        expect(await lint('*.{md,ts}')).toEqual(oc({ files: 2, cachedFiles: 0, issues: 0 }));

        async function lint(glob: string): Promise<RunResult> {
            const result = await App.lint([glob], options, reporter);
            expect(reporter.errors).toEqual([]);
            return result;
        }
    });
});

let testCounter = 0;

function tempLocation(...parts: string[]): string {
    const currTestName = expect.getState().currentTestName || 'test';
    const testName =
        currTestName.replaceAll(/\W/g, '_') + performance.now().toFixed(2) + '-' + (++testCounter).toString();
    return r(tempRoot, testName, ...parts);
}

interface SampleTest {
    file: string;
    issues: (string | Partial<Issue>)[];
    options?: LinterOptions;
}

function sampleTests(): SampleTest[] {
    // cspell:disable
    return [
        {
            file: path.join(pathSamples, './src/drives.ps1'),
            issues: ['Woude', 'Woude'],
        },
        {
            file: path.join(pathPackageRoot, '../cspell-lib/samples/src/drives.ps1'),
            issues: ['Woude', 'Woude'],
        },
        { file: 'samples/src/drives.ps1', issues: ['Woude', 'Woude'] },
        { file: 'samples/src/sample.c', issues: [] },
        {
            file: 'samples/src/sample.go',
            options: { showSuggestions: true, showContext: true },
            issues: [
                { text: 'longname' },
                { text: 'longname' },
                {
                    text: 'garbbage',
                    suggestions: ac(['garbage', 'garage']),
                    context: oc({ text: 'Deliberate misspelling: garbbage. */' }),
                },
            ],
        },
        { file: 'samples/src/sample.py', issues: ['garbbage'] },
        {
            file: 'samples/src/sample.tex',
            issues: ['includegraphics', 'Zotero'],
        },
        {
            file: path.join(pathSamples, './src/drives.ps1'),
            issues: ['Woude', 'Woude'],
        },
        {
            file: path.join(pathPackageRoot, '../cspell-lib/samples/src/drives.ps1'),
            issues: ['Woude', 'Woude'],
        },
    ];
    // cspell:enable
}

// cspell:ignore flurble rootword ciword nestedword baseword closeword fooword colour zzextraword zzteamword envword specifiedword folderword zqxgenerated zqxnested zqxroot zqxwor zqxword
