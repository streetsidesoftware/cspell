import { promises as fsp } from 'node:fs';
import * as Path from 'node:path';
import * as readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import * as Util from 'node:util';

import { toFileDirURL } from '@cspell/url';
import chalk from 'chalk';
import * as Commander from 'commander';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';

import * as app from './app.mjs';
import { console } from './console.js';
import * as Link from './link.js';
import { createTempFolder, pathPackageRoot } from './test/test.helper.js';
import { mergeAsyncIterables } from './util/async.js';

interface Constructable {
    new (...args: any[]): any;
}

vi.mock('readline');

const __filename = fileURLToPath(import.meta.url);

const mockCreateInterface = vi.mocked(readline.createInterface);

const hideOutput = true;

const projectRoot = pathPackageRoot;
const repoRoot = Path.join(projectRoot, '../..');
const projectRootUri = toFileDirURL(projectRoot);
const multiBase = 'samples/config-search/multiple-configs/cspell.base.json';
const multiCi = 'samples/config-search/multiple-configs/ci/cspell.ci.json';

function argv(...args: string[]): string[] {
    return [...process.argv.slice(0, 2), ...args];
}

function getCommander() {
    return new Commander.Command();
}

function pathRoot(...parts: string[]): string {
    return Path.join(projectRoot, ...parts);
}

function pathSamples(...parts: string[]): string {
    return pathRoot('samples', ...parts);
}

function pathFix(...parts: string[]): string {
    return pathRoot('fixtures', ...parts);
}

function pathFeat(...parts: string[]): string {
    return pathFix('features', ...parts);
}

function pathGlobRoot(...parts: string[]): string {
    return pathFeat('glob-root', ...parts);
}

function pTestFix(...parts: string[]): string {
    return Path.join(repoRoot, 'test-fixtures', ...parts);
}

function pIssues(...parts: string[]): string {
    return pTestFix('issues', ...parts);
}

/**
 * Create `--root=` argument for a feature directory.
 */
function rpFeat(feat: string, ...parts: string[]): string {
    return '--root=' + pathFeat(feat, ...parts);
}

/**
 * Create `--root=` argument for a fixture directory.
 */
function rpFix(fix: string, ...parts: string[]): string {
    return '--root=' + pathFix(fix, ...parts);
}

/**
 * Create `--config=` argument for a feature directory.
 */
function cpFeat(feat: string, ...rest: string[]) {
    return `--config=${pathFeat(feat, ...rest)}`;
}

/**
 * Create `--config=` argument for a fixture directory.
 */
function cpFix(fixture: string, ...rest: string[]) {
    return `--config=${pathFix(fixture, ...rest)}`;
}

function rcFix(fixture: string, config: string): string[] {
    return [rpFix(fixture), cpFix(fixture, config)];
}

// [message, args, resolve, error, log, info]
type ErrorCheck = undefined | Constructable | string | RegExp;

interface TestCase {
    msg: string;
    testArgs: string[];
    errorCheck: ErrorCheck;
    eError: boolean;
    eLog: boolean;
    eInfo: boolean;
}

interface ArgsTestCase {
    args: string | string[];
    errorCheck: ErrorCheck;
    eError: boolean;
    eLog: boolean;
    eInfo: boolean;
}

class RecordStdStream {
    private static columnWidth = 80;
    private write = process.stdout.write.bind(process.stdout);
    private streamWrite: StdoutWrite | undefined;
    private columns: number = process.stdout.columns;
    readonly text: string[] = [];

    startCapture() {
        this.stopCapture();
        this.streamWrite = process[this.stream].write;
        this.columns = process[this.stream].columns;
        process[this.stream].write = this.capture.bind(this);
        process[this.stream].columns = RecordStdStream.columnWidth;
    }

    stopCapture() {
        if (this.streamWrite) {
            process[this.stream].write = this.streamWrite;
            process[this.stream].columns = this.columns;
        }
        this.streamWrite = undefined;
    }

    private capture(buffer: Uint8Array | string, cb?: Callback): boolean;
    private capture(str: Uint8Array | string, encoding?: BufferEncoding, cb?: Callback): boolean;
    private capture(str: Uint8Array | string, encodingOrCb?: BufferEncoding | Callback, cb?: Callback): boolean {
        cb = cb || (typeof encodingOrCb === 'function' ? encodingOrCb : undefined);
        if (typeof str === 'string') {
            const t = this.text.pop() || '';
            const lines = str.split(/\r?\n/g);
            lines[0] = t + lines[0];
            this.text.push(...lines);
        }
        const encoding = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
        hideOutput && cb && cb();
        return hideOutput || (encoding ? this.write(str, encoding, cb) : this.write(str, cb));
    }

    clear() {
        this.text.length = 0;
    }

    constructor(readonly stream: 'stdout' | 'stderr' = 'stdout') {}
}

const colorLevel = chalk.level;

describe('Validate cli', () => {
    const logger = makeLogger();
    let error = vi.spyOn(console.stderrChannel, 'write').mockName('console.error').mockImplementation(logger.error);
    let log = vi.spyOn(console.stdoutChannel, 'write').mockName('console.log').mockImplementation(logger.log);
    let info = vi.spyOn(console, 'info').mockName('console.info').mockImplementation(logger.info);
    const listGlobalImports = vi.spyOn(Link, 'listGlobalImports').mockName('istGlobalImports');
    const addPathsToGlobalImports = vi.spyOn(Link, 'addPathsToGlobalImports').mockName('addPathsToGlobalImports');
    const removePathsFromGlobalImports = vi
        .spyOn(Link, 'removePathsFromGlobalImports')
        .mockName('removePathsFromGlobalImports');
    const captureStdout = new RecordStdStream();
    const captureStderr = new RecordStdStream('stderr');

    const argDict = (dict: string) => `--dictionary=${dict}`;
    const argDDict = (dict: string) => `--disable-dictionary=${dict}`;
    const argNDict = (dict: string) => `--no-dictionary=${dict}`;

    beforeEach(() => {
        mockCreateInterface.mockClear();
        logger.clear();
        vi.spyOn(console.stderrChannel, 'getColorLevel').mockReturnValue(0);
        vi.spyOn(console.stdoutChannel, 'getColorLevel').mockReturnValue(0);
        error = vi.spyOn(console.stderrChannel, 'write').mockName('console.error').mockImplementation(logger.error);
        log = vi.spyOn(console.stdoutChannel, 'write').mockName('console.log').mockImplementation(logger.log);
        info = vi.spyOn(console, 'info').mockName('console.info').mockImplementation(logger.info);
        captureStdout.startCapture();
        captureStderr.startCapture();
        chalk.level = 3;
        vi.stubEnv('COLUMNS', '');
    });

    afterEach(() => {
        info.mockClear();
        log.mockClear();
        error.mockClear();
        listGlobalImports.mockClear();
        addPathsToGlobalImports.mockClear();
        removePathsFromGlobalImports.mockClear();
        captureStdout.stopCapture();
        captureStdout.clear();
        captureStderr.stopCapture();
        captureStderr.clear();
        chalk.level = colorLevel;
        vi.unstubAllEnvs(); // cspell:ignore unstub
    });

    const failFastConfig = pathSamples('fail-fast/fail-fast-cspell.json');

    const vdConfig = pathFeat('validate-directives', 'cspell-validate.json');
    const failFastRoot = pathSamples('fail-fast');
    const searchStopRoot = pathSamples('config-search/search-stop/src');
    const stopAboveRoot = pathSamples('config-search/stop-above/project');
    const specifiedRoot = pathSamples('config-search/specified-config');
    const specifiedArgs = (config: string, ...args: string[]) => [
        ...['-r', specifiedRoot, '--config', Path.join(specifiedRoot, config), '--report', 'flagged', '**/*.md'],
        ...args,
    ];
    const specifiedCi = specifiedArgs('cspell.ci.json');
    const specifiedStrict = specifiedArgs('packages/foo/cspell.strict.json');
    const stopAt = (dir: string) => ['--stop-config-search-at', Path.join(specifiedRoot, dir)];
    const multiRoot = 'samples/config-search/multiple-configs';
    const multiArgs = (...configs: string[]) => [
        ...['-r', multiRoot, '**/*.md'],
        ...configs.flatMap((config) => ['--config', Path.join(multiRoot, config)]),
    ];

    test.each`
        msg                                                  | testArgs                                                                                                                                                 | errorCheck                  | eError   | eLog     | eInfo
        ${'with errors and excludes'}                        | ${['-r', 'samples', '*', '-e', 'Dutch.txt', '-c', 'samples/.cspell.json']}                                                                               | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'no-args'}                                         | ${[]}                                                                                                                                                    | ${'outputHelp'}             | ${false} | ${false} | ${false}
        ${'current_file'}                                    | ${[__filename]}                                                                                                                                          | ${undefined}                | ${true}  | ${false} | ${false}
        ${'current_file --show-perf-summary'}                | ${[__filename, '--show-perf-summary']}                                                                                                                   | ${undefined}                | ${true}  | ${false} | ${false}
        ${'with spelling errors Dutch.txt'}                  | ${[pathSamples('Dutch.txt')]}                                                                                                                            | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'with spelling errors Dutch.txt words only'}       | ${[pathSamples('Dutch.txt'), '--wordsOnly']}                                                                                                             | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'with spelling errors Dutch.txt --legacy'}         | ${[pathSamples('Dutch.txt'), '--legacy']}                                                                                                                | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'with spelling errors --silent Dutch.txt'}         | ${['--silent', pathSamples('Dutch.txt')]}                                                                                                                | ${app.CheckFailed}          | ${false} | ${false} | ${false}
        ${'current_file languageId'}                         | ${[__filename, '--languageId=typescript']}                                                                                                               | ${undefined}                | ${true}  | ${false} | ${false}
        ${'check help'}                                      | ${['check', '--help']}                                                                                                                                   | ${'outputHelp'}             | ${false} | ${false} | ${false}
        ${'check LICENSE'}                                   | ${['check', pathRoot('LICENSE')]}                                                                                                                        | ${undefined}                | ${false} | ${true}  | ${false}
        ${'check missing'}                                   | ${['check', pathRoot('missing-file.txt')]}                                                                                                               | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'check a folder'}                                  | ${['check', pathFix('misc')]}                                                                                                                            | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'check with spelling errors'}                      | ${['check', pathSamples('Dutch.txt')]}                                                                                                                   | ${app.CheckFailed}          | ${false} | ${true}  | ${false}
        ${'check with a missing config'}                     | ${['check', '-c', pathRoot('missing.json'), pathRoot('LICENSE')]}                                                                                        | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'dictionaries with a missing config'}              | ${['dictionaries', '-c', pathRoot('missing.json')]}                                                                                                      | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'trace with a missing config'}                     | ${['trace', '-c', pathRoot('missing.json'), 'hello']}                                                                                                    | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'suggest with a missing config'}                   | ${['suggest', '-c', pathRoot('missing.json'), 'hello']}                                                                                                  | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'check --json with a missing config'}              | ${['check', '--json', '-c', pathRoot('missing.json'), pathRoot('LICENSE')]}                                                                              | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'check with two missing configs'}                  | ${['check', '-c', pathRoot('missing.json'), '-c', multiBase, '-c', pathRoot('missing2.json'), pathRoot('LICENSE')]}                                      | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'dictionaries with two missing configs'}           | ${['dictionaries', '-c', pathRoot('missing.json'), '-c', multiBase, '-c', pathRoot('missing2.json')]}                                                    | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'trace with two missing configs'}                  | ${['trace', '-c', pathRoot('missing.json'), '-c', multiBase, '-c', pathRoot('missing2.json'), 'hello']}                                                  | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'suggest with two missing configs'}                | ${['suggest', '-c', pathRoot('missing.json'), '-c', multiBase, '-c', pathRoot('missing2.json'), 'hello']}                                                | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'check with two configs'}                          | ${['check', '-c', multiBase, '-c', multiCi, pathSamples('config-search/multiple-configs/src/text.md')]}                                                  | ${app.CheckFailed}          | ${false} | ${true}  | ${false}
        ${'check with two configs reversed'}                 | ${['check', '-c', multiCi, '-c', multiBase, pathSamples('config-search/multiple-configs/src/text.md')]}                                                  | ${app.CheckFailed}          | ${false} | ${true}  | ${false}
        ${'LICENSE'}                                         | ${[pathRoot('LICENSE')]}                                                                                                                                 | ${undefined}                | ${true}  | ${false} | ${false}
        ${'samples/Dutch.txt'}                               | ${[pathSamples('Dutch.txt')]}                                                                                                                            | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'with forbidden words'}                            | ${[pathSamples('src/sample-with-forbidden-words.md')]}                                                                                                   | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'current_file --verbose'}                          | ${['--verbose', __filename]}                                                                                                                             | ${undefined}                | ${true}  | ${false} | ${false}
        ${'current_file --verbose --verbose'}                | ${['--verbose', '--verbose', __filename]}                                                                                                                | ${undefined}                | ${true}  | ${false} | ${true}
        ${'bad config'}                                      | ${['-c', __filename + '.x', __filename]}                                                                                                                 | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'not found error by default'}                      | ${['*.not']}                                                                                                                                             | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find with error'}                            | ${['*.not', '--must-find-files']}                                                                                                                        | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find force no error'}                        | ${['*.not', '--no-must-find-files']}                                                                                                                     | ${undefined}                | ${true}  | ${false} | ${false}
        ${'must find --file checked'}                        | ${[rpFeat('must-find-files'), '--file', 'checked.md']}                                                                                                   | ${undefined}                | ${true}  | ${false} | ${false}
        ${'must find --file ignorePaths'}                    | ${[rpFeat('must-find-files'), '--file', 'excluded/excluded.md']}                                                                                         | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find --file not in files'}                   | ${[rpFeat('must-find-files'), '--file', 'not-in-files.txt']}                                                                                             | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find --file disabled'}                       | ${[rpFeat('must-find-files'), '--file', 'disabled.md']}                                                                                                  | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find --file binary'}                         | ${[rpFeat('must-find-files'), '--file', Path.join(repoRoot, 'resources/patreon.png')]}                                                                   | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find --file checked and skipped'}            | ${[rpFeat('must-find-files'), '--file', 'checked.md', '--file', 'excluded/excluded.md']}                                                                 | ${undefined}                | ${true}  | ${false} | ${false}
        ${'must find glob disabled'}                         | ${[rpFeat('must-find-files'), 'disabled.md']}                                                                                                            | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'must find --no-must-find-files skipped'}          | ${[rpFeat('must-find-files'), '--file', 'disabled.md', '--no-must-find-files']}                                                                          | ${undefined}                | ${true}  | ${false} | ${false}
        ${'must find --silent skipped'}                      | ${[rpFeat('must-find-files'), '--silent', '--file', 'disabled.md']}                                                                                      | ${app.CheckFailed}          | ${false} | ${false} | ${false}
        ${'globs filter --file'}                             | ${[rpFeat('must-find-files'), '*.md', '--file', 'checked.md', '--file', 'not-in-files.txt']}                                                             | ${undefined}                | ${true}  | ${false} | ${false}
        ${'globs filter out every --file'}                   | ${[rpFeat('must-find-files'), '*.txt', '--file', 'checked.md']}                                                                                          | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'globs replace files setting for --file'}          | ${[rpFeat('must-find-files'), '*.txt', '--file', 'not-in-files.txt']}                                                                                    | ${undefined}                | ${true}  | ${false} | ${false}
        ${'cspell-bad.json'}                                 | ${['-c', pathSamples('cspell-bad.json'), __filename]}                                                                                                    | ${undefined}                | ${true}  | ${false} | ${false}
        ${'cspell-import-missing.json'}                      | ${['-c', pathSamples('linked/cspell-import-missing.json'), __filename]}                                                                                  | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--fail-fast no option'}                           | ${['-r', failFastRoot, '*.txt']}                                                                                                                         | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--fail-fast with option'}                         | ${['-r', failFastRoot, '--fail-fast', '*.txt']}                                                                                                          | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--fail-fast with config'}                         | ${['-r', failFastRoot, '-c', failFastConfig, '*.txt']}                                                                                                   | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--no-fail-fast with config'}                      | ${['-r', failFastRoot, '--no-fail-fast', '-c', failFastConfig, '*.txt']}                                                                                 | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'Explicit file://'}                                | ${[rpFix('misc'), 'file://star-not.md']}                                                                                                                 | ${undefined}                | ${true}  | ${false} | ${false}
        ${'Explicit not found file://'}                      | ${[rpFix('misc'), 'file://not-fond.md']}                                                                                                                 | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'glob in single quotes'}                           | ${[rpFix('misc'), "'star-not.md'"]}                                                                                                                      | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'typos'}                                           | ${[rpFix('features/typos'), '--no-progress', '.']}                                                                                                       | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'typos --color'}                                   | ${[rpFix('features/typos'), '--no-progress', '--color', '.']}                                                                                            | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'typos --no-color'}                                | ${[rpFix('features/typos'), '--no-progress', '--no-color', '.']}                                                                                         | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'typos --no-show-suggestions'}                     | ${[rpFix('features/typos'), '--no-progress', '--no-show-suggestions', '.']}                                                                              | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'typos --show-suggestions'}                        | ${[rpFix('features/typos'), '--no-progress', '--show-suggestions', '**']}                                                                                | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'typos --issue-template'}                          | ${[rpFix('features/typos'), '--no-progress', '.', '--issue-template', '$text']}                                                                          | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'inline suggest'}                                  | ${[rpFix('features/inline-suggest'), '--no-progress', '--show-suggestions', '.']}                                                                        | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'reporter'}                                        | ${[rpFeat('reporter'), '-e', 'issues.md']}                                                                                                               | ${undefined}                | ${false} | ${true}  | ${false}
        ${'reporter with spelling issues'}                   | ${[rpFeat('reporter')]}                                                                                                                                  | ${app.CheckFailed}          | ${false} | ${true}  | ${false}
        ${'verify globRoot works'}                           | ${[rpFix('globRoot'), '.']}                                                                                                                              | ${undefined}                | ${true}  | ${false} | ${false}
        ${'reporting level flagged'}                         | ${[rpFeat('unknown-words'), '--report=flagged', '.']}                                                                                                    | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'reporting level typos'}                           | ${[rpFeat('unknown-words'), '--report=typos', '.']}                                                                                                      | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'reporting level simple'}                          | ${[rpFeat('unknown-words'), '--report=simple', '.']}                                                                                                     | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'reporting level all'}                             | ${[rpFeat('unknown-words'), '--report=all', '.']}                                                                                                        | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'validate directives off'}                         | ${[rpFeat('validate-directives'), '--no-progress', 'notes.md']}                                                                                          | ${undefined}                | ${true}  | ${false} | ${false}
        ${'--validate-directives'}                           | ${[rpFeat('validate-directives'), '--no-progress', '--validate-directives', 'notes.md']}                                                                 | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'validateDirectives in config'}                    | ${[rpFeat('validate-directives'), '-c', vdConfig, 'notes.md']}                                                                                           | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--no-validate-directives over config'}            | ${[rpFeat('validate-directives'), '-c', vdConfig, '--no-validate-directives', 'notes.md']}                                                               | ${undefined}                | ${true}  | ${false} | ${false}
        ${'max-file-size'}                                   | ${[rpFeat('max-file-size'), '.']}                                                                                                                        | ${undefined}                | ${true}  | ${false} | ${false}
        ${'max-file-size 1mb'}                               | ${[rpFeat('max-file-size'), '--max-file-size=1mb', '.']}                                                                                                 | ${undefined}                | ${true}  | ${false} | ${false}
        ${'max-file-size 1meg'}                              | ${[rpFeat('max-file-size'), '--max-file-size=1meg', '.']}                                                                                                | ${Commander.CommanderError} | ${false} | ${false} | ${false}
        ${'max-file-size bad'}                               | ${[rpFeat('max-file-size'), cpFeat('max-file-size', 'bad-size.cspell.config.yaml'), '.']}                                                                | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--continue-on-error'}                             | ${[...rcFix('import/import-errors', 'cspell.config.yaml'), '--continue-on-error', '*.md']}                                                               | ${undefined}                | ${true}  | ${false} | ${false}
        ${'--continue-on-error - missing import'}            | ${[...rcFix('import/import-errors', 'missing-import.yaml'), '--continue-on-error', '*.md']}                                                              | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--continue-on-error - missing dict'}              | ${[...rcFix('import/import-errors', 'missing-dict.yaml'), '--continue-on-error', '*.md']}                                                                | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--continue-on-error - import & spelling'}         | ${[...rcFix('import/import-errors', 'missing-import.yaml'), '--continue-on-error', '*.txt']}                                                             | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--continue-on-error - missing config'}            | ${[...rcFix('import/import-errors', 'missing.yaml'), '--continue-on-error', '*.txt']}                                                                    | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--continue-on-error - malformed config URL'}      | ${[rpFix('import/import-errors'), '--config=https://[', '--continue-on-error', '*.txt']}                                                                 | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--continue-on-error - import & spelling, stop'}   | ${[...rcFix('import/import-errors', 'missing-import.yaml'), '--stop-config-search-at', pathFix('import/import-errors'), '--continue-on-error', '*.txt']} | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'nested file uses the parent config'}              | ${['-r', searchStopRoot, 'nested/notes.md']}                                                                                                             | ${undefined}                | ${true}  | ${false} | ${false}
        ${'--stop-config-search-at nested file'}             | ${['-r', searchStopRoot, '--stop-config-search-at', searchStopRoot, 'nested/notes.md']}                                                                  | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--stop-config-search-at skips ignorePaths above'} | ${['-r', stopAboveRoot, '--stop-config-search-at', stopAboveRoot, 'ignored/notes.md']}                                                                   | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'specified-config without --config'}               | ${['-r', specifiedRoot, '--report', 'flagged', '**/*.md']}                                                                                               | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config beside the root config'}                 | ${specifiedCi}                                                                                                                                           | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config in a subfolder'}                         | ${specifiedStrict}                                                                                                                                       | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config with a stop at the root'}                | ${[...specifiedCi, ...stopAt('.')]}                                                                                                                      | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config with a stop below the root'}             | ${[...specifiedCi, ...stopAt('packages/foo')]}                                                                                                           | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config twice'}                                  | ${multiArgs('cspell.base.json', 'ci/cspell.ci.json')}                                                                                                    | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config twice in reverse order'}                 | ${multiArgs('ci/cspell.ci.json', 'cspell.base.json')}                                                                                                    | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config twice, one found again'}                 | ${multiArgs('packages/foo/cspell.json', 'cspell.base.json')}                                                                                             | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config twice with a stop at the root'}          | ${[...multiArgs('cspell.base.json', 'ci/cspell.ci.json'), '--stop-config-search-at', multiRoot]}                                                         | ${app.CheckFailed}          | ${true}  | ${true}  | ${false}
        ${'--config twice, one missing'}                     | ${multiArgs('cspell.base.json', 'missing.json')}                                                                                                         | ${app.CheckFailed}          | ${true}  | ${false} | ${false}
        ${'--config twice --verbose --verbose'}              | ${[...multiArgs('cspell.base.json', 'ci/cspell.ci.json'), '-v', '-v']}                                                                                   | ${app.CheckFailed}          | ${true}  | ${true}  | ${true}
        ${'--config once --verbose --verbose'}               | ${['-r', multiRoot, '**/*.md', '--config', `./${multiRoot}/cspell.base.json`, '-v', '-v']}                                                               | ${app.CheckFailed}          | ${true}  | ${true}  | ${true}
    `('app $msg Expect Error: $errorCheck', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();
        expect(logger.normalizedHistory()).toMatchSnapshot();
        expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
    });

    test.each`
        msg                                          | testArgs                                                                  | errorCheck         | eError   | eLog    | eInfo
        ${'check --json LICENSE'}                    | ${['check', '--json', pathRoot('LICENSE')]}                               | ${undefined}       | ${false} | ${true} | ${false}
        ${'check --json with spelling errors'}       | ${['check', '--json', pathSamples('Dutch.txt')]}                          | ${app.CheckFailed} | ${false} | ${true} | ${false}
        ${'check --json missing'}                    | ${['check', '--json', pathRoot('missing-file.txt')]}                      | ${app.CheckFailed} | ${false} | ${true} | ${false}
        ${'check --json missing among valid files'}  | ${['check', '--json', pathRoot('LICENSE'), pathRoot('missing-file.txt')]} | ${app.CheckFailed} | ${false} | ${true} | ${false}
        ${'check --json --no-exit-code with errors'} | ${['check', '--json', '--no-exit-code', pathSamples('Dutch.txt')]}        | ${app.CheckFailed} | ${false} | ${true} | ${false}
    `('app $msg Expect Error: $errorCheck', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();

        const jsonData = parseCheckJsonOutput().map((r) => ({
            ...r,
            filename: Path.relative('.', r.filename).replaceAll('\\', '/'),
        }));

        expect(jsonData).toMatchSnapshot();
        expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
    });

    test.each`
        command           | testArgs
        ${'check'}        | ${['check', pathRoot('LICENSE')]}
        ${'dictionaries'} | ${['dictionaries']}
        ${'trace'}        | ${['trace', 'hello']}
        ${'suggest'}      | ${['suggest', 'hello']}
    `('app $command reports a missing CSPELL_CONFIG_PATH', async ({ testArgs }: { testArgs: string[] }) => {
        vi.stubEnv('CSPELL_CONFIG_PATH', pathRoot('missing.json'));
        const result = app.run(getCommander(), argv(...testArgs));
        await expect(result).rejects.toThrow(app.CheckFailed);
        expect(log).not.toHaveBeenCalled();
        expect(logger.normalizedHistory()).toMatchSnapshot();
    });

    describe.each`
        command           | testArgs
        ${'lint'}         | ${['lint', pathRoot('LICENSE')]}
        ${'check'}        | ${['check', pathRoot('LICENSE')]}
        ${'check --json'} | ${['check', '--json', pathRoot('LICENSE')]}
        ${'dictionaries'} | ${['dictionaries']}
        ${'trace'}        | ${['trace', 'hello']}
        ${'suggest'}      | ${['suggest', 'hello']}
    `('app $command reports a malformed config URL', ({ testArgs }: { testArgs: string[] }) => {
        test('specified by --config', async () => {
            await expectConfigError([...testArgs, '--config', 'https://[']);
        });

        test('specified by CSPELL_CONFIG_PATH', async () => {
            vi.stubEnv('CSPELL_CONFIG_PATH', 'https://[');
            await expectConfigError(testArgs);
        });

        async function expectConfigError(args: string[]) {
            const result = app.run(getCommander(), argv(...args));
            await expect(result).rejects.toThrow(app.CheckFailed);
            await expect(result).rejects.toHaveProperty('exitCode', 1);
            expect(log).not.toHaveBeenCalled();
            const lines = logger.normalizedHistory().split('\n');
            expect(lines.slice(0, 2)).toEqual([
                'error\tConfiguration: Failed to read config file: "https://["',
                'error\t  Invalid URL',
            ]);
            expect(lines).not.toContainEqual(expect.stringMatching(/^error\s+at /));
        }
    });

    test.each`
        command           | testArgs
        ${'check'}        | ${['check', pathRoot('LICENSE')]}
        ${'check --json'} | ${['check', '--json', pathRoot('LICENSE')]}
        ${'dictionaries'} | ${['dictionaries']}
        ${'trace'}        | ${['trace', 'hello']}
        ${'suggest'}      | ${['suggest', 'hello']}
    `('app $command reports a broken config found by searching', async ({ testArgs }: { testArgs: string[] }) => {
        const cwd = vi.spyOn(process, 'cwd').mockReturnValue(pathFix('import/searched-import-error'));
        onTestFinished(() => cwd.mockRestore());
        const result = app.run(getCommander(), argv(...testArgs));
        await expect(result).rejects.toThrow(app.CheckFailed);
        expect(log).not.toHaveBeenCalled();
        expect(logger.normalizedHistory()).toMatchSnapshot();
    });

    // The config in the current directory disables searching, so name one that does not.
    const fileWithBrokenConfig = [
        pathFix('import/searched-import-error/README.md'),
        '--config',
        pathFix('issue-7837/cspell.config.yaml'),
    ];

    test('app check reports a broken config next to the file', async () => {
        const result = app.run(getCommander(), argv('check', ...fileWithBrokenConfig));
        await expect(result).rejects.toThrow(app.CheckFailed);
        await expect(result).rejects.toHaveProperty('exitCode', 1);
        expect(logger.normalizedHistory()).toMatchSnapshot();
    });

    test('app check --json reports a broken config next to the file', async () => {
        const result = app.run(getCommander(), argv('check', '--json', ...fileWithBrokenConfig));
        await expect(result).rejects.toThrow(app.CheckFailed);
        expect(parseCheckJsonOutput()).toEqual([
            {
                filename: fileWithBrokenConfig[0],
                error: expect.stringContaining('Failed to resolve configuration file'),
            },
        ]);
    });

    interface CheckJsonFileResult {
        filename: string;
        items?: { text: string; startPos: number; endPos: number; flagIE: string; isError?: boolean }[];
        error?: string;
    }

    function parseCheckJsonOutput(): CheckJsonFileResult[] {
        const jsonText = logger.history
            .filter((line) => line.startsWith('log\t'))
            .map((line) => line.slice('log\t'.length))
            .join('\n');
        return JSON.parse(jsonText);
    }

    test('check --json emits well-formed JSON with results per file', async () => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv('check', '--json', pathSamples('Dutch.txt'));
        const result = app.run(commander, args);
        await expect(result).rejects.toThrow(app.CheckFailed);

        const parsed = parseCheckJsonOutput();
        expect(parsed).toHaveLength(1);
        expect(parsed[0].filename).toBe(pathSamples('Dutch.txt'));
        expect(parsed[0].error).toBeUndefined();
        expect(parsed[0].items?.some((item) => item.isError)).toBe(true);
    });

    test('check --json still emits valid JSON when a file is missing', async () => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv('check', '--json', pathRoot('LICENSE'), pathRoot('missing-file.txt'));
        const result = app.run(commander, args);
        await expect(result).rejects.toThrow(app.CheckFailed);

        const parsed = parseCheckJsonOutput();
        expect(parsed).toHaveLength(2);
        expect(parsed[0].filename).toBe(pathRoot('LICENSE'));
        expect(parsed[0].error).toBeUndefined();
        expect(parsed[1]).toEqual({ filename: pathRoot('missing-file.txt'), error: 'File not found' });
    });

    test('check --json --no-exit-code sets exitCode 0 while still emitting JSON', async () => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv('check', '--json', '--no-exit-code', pathSamples('Dutch.txt'));
        const result = app.run(commander, args);
        await expect(result).rejects.toThrow(app.CheckFailed);
        await expect(result).rejects.toMatchObject({ exitCode: 0 });

        const parsed = parseCheckJsonOutput();
        expect(parsed[0].items?.some((item) => item.isError)).toBe(true);
    });

    test.each`
        msg                           | testArgs                                                                           | errorCheck         | eError  | eLog     | eInfo
        ${'issue-2998 --language-id'} | ${[rpFix('issue-2998'), '-v', '-v', '--language-id=fix', 'fix-words.txt']}         | ${undefined}       | ${true} | ${false} | ${true}
        ${'issue-4811 **/README.md'}  | ${['-r', pIssues('issue-4811'), '--no-progress', '**/README.md']}                  | ${undefined}       | ${true} | ${false} | ${false}
        ${'issue-4811'}               | ${['-r', pIssues('issue-4811'), '--no-progress', '.']}                             | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'issue-5150'}               | ${[rpFix('issue-5150'), '--no-progress', '.']}                                     | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'issue-6373 .'}             | ${[rpFix('issue-6373'), '--no-progress', '.']}                                     | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'issue-6373'}               | ${[rpFix('issue-6373'), '--no-progress']}                                          | ${undefined}       | ${true} | ${false} | ${false}
        ${'issue-6353'}               | ${[rpFix('issue-6353'), '--no-progress']}                                          | ${undefined}       | ${true} | ${false} | ${true}
        ${'issue-7837'}               | ${[rpFix('issue-7837'), '.']}                                                      | ${app.CheckFailed} | ${true} | ${false} | ${false}
        ${'issue-7902'}               | ${[rpFix('issue-7902'), '.']}                                                      | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'issue-8200'}               | ${[rpFix('issue-8200'), '-vv', '.']}                                               | ${undefined}       | ${true} | ${false} | ${true}
        ${'language-id disabled'}     | ${[rpFeat('language-id'), '--no-progress', 'notes.txt']}                           | ${app.CheckFailed} | ${true} | ${false} | ${false}
        ${'language-id markdown'}     | ${[rpFeat('language-id'), '--no-progress', '--language-id=markdown', 'notes.txt']} | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'language-id locale fr'}    | ${[rpFeat('language-id'), '--no-progress', '--locale=fr', 'notes.txt']}            | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'soft word breaks merged'}  | ${[rpFeat('soft-word-breaks'), '--no-progress', '.']}                              | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'substitutions merged'}     | ${[rpFeat('substitutions'), '--no-progress', '.']}                                 | ${app.CheckFailed} | ${true} | ${true}  | ${false}
        ${'yaml quote disabled'}      | ${[rpFeat('yaml-single-quote-disabled'), '--no-progress', '.']}                    | ${app.CheckFailed} | ${true} | ${true}  | ${false}
    `('app $msg Expect Error: $errorCheck', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();
        expect(logger.normalizedHistory()).toMatchSnapshot();
        expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
    });

    test.each`
        msg                                                | testArgs                                                                 | errorCheck         | eError  | eLog     | eInfo    | notes
        ${'lint --disable-dictionary'}                     | ${[rpFeat('dictionaries'), argDDict('words'), '*.md']}                   | ${app.CheckFailed} | ${true} | ${true}  | ${false} | ${'Disable dictionary words'}
        ${'lint --dictionary=!words'}                      | ${[rpFeat('dictionaries'), argDict('!words'), '*.md']}                   | ${app.CheckFailed} | ${true} | ${true}  | ${false} | ${'Disable --dictionary=!words'}
        ${'lint --no-dictionary=words'}                    | ${[rpFeat('dictionaries'), argNDict('words'), '*.md']}                   | ${app.CheckFailed} | ${true} | ${true}  | ${false} | ${'Disable --no-dictionary=words'}
        ${'lint --disable-dictionary --enable-dictionary'} | ${[rpFeat('dictionaries'), argDDict('words'), argDict('words'), '*.md']} | ${undefined}       | ${true} | ${false} | ${false} | ${'Disable and reenable dictionary words'}
    `('app lint $msg Expect Error: $errorCheck', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();
        expect(logger.normalizedHistory()).toMatchSnapshot();
        expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
    });

    test.each`
        args                                                    | errorCheck                                                                         | eError   | eLog     | eInfo
        ${'lint --file package.json --force-check'}             | ${undefined}                                                                       | ${true}  | ${false} | ${false}
        ${'lint README.md --force-check'}                       | ${'error: --force-check requires --file, --files, or --file-list to be specified'} | ${false} | ${false} | ${false}
        ${'lint README.md --file-list files.txt --force-check'} | ${'error: mixing globs and --force-check is not supported'}                        | ${false} | ${false} | ${false}
    `(
        'app --force-check $args Expect Error: $errorCheck',
        async ({ args: testArgs, errorCheck, eError, eLog, eInfo }: ArgsTestCase) => {
            testArgs = typeof testArgs === 'string' ? testArgs.split(' ') : testArgs;
            chalk.level = 1;
            const commander = getCommander();
            const args = argv(...testArgs);
            const result = app.run(commander, args);
            await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

            eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
            eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
            eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

            expect(captureStdout.text).toMatchSnapshot();
            expect(logger.normalizedHistory()).toMatchSnapshot();
            expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
        },
    );

    test.each`
        flags                       | exitCode
        ${[]}                       | ${1}
        ${['--no-must-find-files']} | ${0}
    `('lint $flags when the files setting matches nothing', async ({ flags, exitCode }) => {
        const root = await createTempFolder(import.meta.url, 'unmatched-files');
        await fsp.writeFile(Path.join(root, 'cspell.json'), '{"version": "0.2", "files": ["*.txt"]}');
        const result = app.run(getCommander(), argv('lint', '--root', root, ...flags));
        if (exitCode) {
            await expect(result).rejects.toMatchObject({ exitCode });
            expect(logger.normalizedHistory()).toContain('No files found to check.');
        } else {
            await expect(result).resolves.toBeUndefined();
            expect(logger.normalizedHistory()).not.toContain('No files found to check.');
        }
        expect(captureStdout.text).toEqual([]);
        expect(logger.normalizedHistory()).toContain('Files checked: 0');
    });

    describe('--follow-symlinks', () => {
        let tmp = '';

        beforeAll(async () => {
            tmp = await createTempFolder(import.meta.url, 'follow-symlinks');
            await fsp.mkdir(Path.join(tmp, 'target'));
            await fsp.mkdir(Path.join(tmp, 'repo'));
            await fsp.writeFile(Path.join(tmp, 'target/words.txt'), 'zqxtarget\n');
            await fsp.writeFile(Path.join(tmp, 'repo/cspell.json'), '{"version": "0.2"}\n');
            await fsp.symlink(Path.join(tmp, 'target'), Path.join(tmp, 'repo/linked-dir'), 'junction');
        });

        afterAll(async () => {
            delete process.env['CSPELL_FOLLOW_SYMLINKS'];
            delete process.env['CSPELL_GLOB_SYMLINKS'];
            await fsp.rm(tmp, { recursive: true, force: true });
        });

        // cspell:ignore zqxtarget
        test.each`
            args                                      | env          | issues
            ${[]}                                     | ${undefined} | ${false}
            ${['--follow-symlinks']}                  | ${undefined} | ${true}
            ${['--no-follow-symlinks']}               | ${undefined} | ${false}
            ${[]}                                     | ${'true'}    | ${true}
            ${['--no-follow-symlinks']}               | ${'true'}    | ${false}
            ${['--follow-symlinks', '--force-check']} | ${undefined} | ${true}
        `('lint --file linked-dir/words.txt $args CSPELL_FOLLOW_SYMLINKS=$env', async ({ args, env, issues }) => {
            if (env === undefined) {
                delete process.env['CSPELL_FOLLOW_SYMLINKS'];
            } else {
                process.env['CSPELL_FOLLOW_SYMLINKS'] = env;
            }
            chalk.level = 0;
            const root = Path.join(tmp, 'repo');
            const commander = getCommander();
            const cmd = argv(
                'lint',
                '--root',
                root,
                '--file',
                'linked-dir/words.txt',
                '--no-progress',
                '--no-must-find-files',
                ...args,
            );
            const result = app.run(commander, cmd);
            await (issues ? expect(result).rejects.toThrow(app.CheckFailed) : expect(result).resolves.toBeUndefined());
            expect(JSON.stringify(logger.normalizedHistory()).includes('zqxtarget')).toBe(issues);
        });

        test.each`
            args                      | env          | issues
            ${[]}                     | ${undefined} | ${false}
            ${['--glob-symlinks']}    | ${undefined} | ${true}
            ${[]}                     | ${'true'}    | ${true}
            ${['--no-glob-symlinks']} | ${'true'}    | ${false}
            ${['--follow-symlinks']}  | ${undefined} | ${false}
        `('lint "linked-dir/*.txt" $args CSPELL_GLOB_SYMLINKS=$env', async ({ args, env, issues }) => {
            delete process.env['CSPELL_FOLLOW_SYMLINKS'];
            if (env === undefined) {
                delete process.env['CSPELL_GLOB_SYMLINKS'];
            } else {
                process.env['CSPELL_GLOB_SYMLINKS'] = env;
            }
            chalk.level = 0;
            const root = Path.join(tmp, 'repo');
            const commander = getCommander();
            const cmd = argv(
                'lint',
                '--root',
                root,
                'linked-dir/*.txt',
                '--no-progress',
                '--no-must-find-files',
                ...args,
            );
            const result = app.run(commander, cmd);
            await (issues ? expect(result).rejects.toThrow(app.CheckFailed) : expect(result).resolves.toBeUndefined());
            expect(JSON.stringify(logger.normalizedHistory()).includes('zqxtarget')).toBe(issues);
        });

        test('lint --file linked-dir/words.txt --force-check', async () => {
            delete process.env['CSPELL_FOLLOW_SYMLINKS'];
            chalk.level = 0;
            const root = Path.join(tmp, 'repo');
            const commander = getCommander();
            const cmd = argv(
                'lint',
                '--root',
                root,
                '--file',
                'linked-dir/words.txt',
                '--no-progress',
                '--force-check',
            );
            const result = app.run(commander, cmd);
            await expect(result).rejects.toThrow(app.CheckFailed);
            expect(JSON.stringify(logger.normalizedHistory()).includes('zqxtarget')).toBe(false);
            expect(error).toHaveBeenCalled();
        });
    });

    describe('${root}', () => {
        // cspell:ignore zqxgenerated zqxvendor zqxsrc zqxoverride

        test.each`
            layout                      | root                 | config                     | generated | vendor
            ${'config above the root'}  | ${'configs/project'} | ${'cspell.json'}           | ${false}  | ${false}
            ${'config above the root'}  | ${'configs/project'} | ${'cspell.glob-root.json'} | ${false}  | ${false}
            ${'config beside the root'} | ${'project'}         | ${'cspell.json'}           | ${false}  | ${true}
            ${'config beside the root'} | ${'project'}         | ${'cspell.glob-root.json'} | ${false}  | ${false}
        `('lint --root with the $layout: $config', async ({ root, config, generated, vendor }) => {
            const cmd = argv(
                'lint',
                '--root',
                pathGlobRoot(root),
                '--config',
                pathGlobRoot('configs', config),
                '--no-progress',
                '**',
            );
            const result = app.run(getCommander(), cmd);
            await expect(result).rejects.toThrow(app.CheckFailed);
            const output = JSON.stringify(logger.normalizedHistory());
            expect(output.includes('zqxgenerated')).toBe(generated);
            expect(output.includes('zqxvendor')).toBe(vendor);
            expect(output.includes('zqxsrc')).toBe(true);
            // The override applies to the root's `src` folder.
            expect(output.includes('zqxoverride')).toBe(false);
        });
    });

    describe('--no-legacy-glob-behavior', () => {
        test.each`
            flags                            | generated
            ${[]}                            | ${false}
            ${['--legacy-glob-behavior']}    | ${false}
            ${['--no-legacy-glob-behavior']} | ${true}
        `('lint --root with a config file without a version $flags', async ({ flags, generated }) => {
            const cmd = argv(
                'lint',
                '--root',
                pathGlobRoot('project'),
                '--config',
                pathGlobRoot('configs', 'cspell.no-version.json'),
                ...flags,
                '--no-progress',
                '**',
            );
            const result = app.run(getCommander(), cmd);
            await expect(result).rejects.toThrow(app.CheckFailed);
            const output = JSON.stringify(logger.normalizedHistory());
            // `/generated/**` is relative to the root unless the switch is disabled.
            expect(output.includes('zqxgenerated')).toBe(generated);
        });
    });

    describe('--no-env-substitution', () => {
        test.each`
            flags                        | replaced
            ${[]}                        | ${true}
            ${['--no-env-substitution']} | ${false}
        `('lint with a dictionary path that has a variable in it $flags', async ({ flags, replaced }) => {
            vi.stubEnv('CSPELL_TEST_DICT_DIR', 'dicts'); // cspell:ignore unstub
            onTestFinished(() => void vi.unstubAllEnvs());
            const cmd = argv('lint', '--root', pathFeat('env-substitution'), ...flags, '--no-progress', '*.md');
            const result = app.run(getCommander(), cmd);
            await (replaced
                ? expect(result).resolves.toBeUndefined()
                : expect(result).rejects.toThrow(app.CheckFailed));
            const output = JSON.stringify([logger.normalizedHistory(), error.mock.calls]);
            expect(output.includes('${env:CSPELL_TEST_DICT_DIR}/words.txt')).toBe(!replaced);
        });
    });

    describe('--trust-level', () => {
        // The config uses `${env:NAME}`, which is an error below `full`.
        const config = ['-c', pathFeat('trust-level/specified/env.json')];
        const file = pathFeat('trust-level/specified/words.txt');

        beforeEach(() => {
            vi.stubEnv('CSPELL_TRUST_LEVEL', undefined);
            vi.stubEnv('CSPELL_TEST_DICT_DIR', pathFeat('trust-level/specified'));
        });

        afterEach(() => {
            vi.unstubAllEnvs();
        });

        test.each`
            command           | args
            ${'lint'}         | ${[file]}
            ${'trace'}        | ${['hello']}
            ${'check'}        | ${[file]}
            ${'suggestions'}  | ${['hello']}
            ${'dictionaries'} | ${[]}
        `('$command uses the level', async ({ command, args }) => {
            const run = (level: string) =>
                app.run(getCommander(), argv(command, ...config, '--trust-level', level, ...args));
            await expect(run('full')).resolves.toBeUndefined();
            await expect(run('none')).rejects.toThrow();
            await expect(run('high')).rejects.toThrow('It must be "full", "low", or "zero".');
        });

        // cspell:ignore foundword
        const sample = ['--root', pathFeat('trust-level/code'), '--no-progress', 'sample.txt'];
        const silentReporter = pathFeat('trust-level/silent-reporter.mjs');

        test.each`
            level     | env          | reporters
            ${'zero'} | ${undefined} | ${[silentReporter]}
            ${'zero'} | ${undefined} | ${['default', silentReporter]}
            ${'full'} | ${'zero'}    | ${[silentReporter]}
        `(
            'lint --trust-level $level --reporter $reporters CSPELL_TRUST_LEVEL=$env stops',
            async ({ level, env, reporters }) => {
                vi.stubEnv('CSPELL_TRUST_LEVEL', env);
                const args = (reporters as string[]).flatMap((reporter) => ['--reporter', reporter]);
                const result = app.run(getCommander(), argv('lint', '--trust-level', level, ...args, ...sample));
                await expect(result).rejects.toThrow(`the reporter ${silentReporter} can't be used`);
                expect(JSON.stringify(logger.normalizedHistory())).not.toContain('foundword');
            },
        );

        test.each(['default', '@cspell/cspell-json-reporter'])(
            'lint --trust-level zero --reporter %s shows the issues',
            async (reporter) => {
                const args = ['--trust-level', 'zero', '--reporter', reporter];
                const result = app.run(getCommander(), argv('lint', ...args, ...sample));
                await expect(result).rejects.toThrow(app.CheckFailed);
                expect(JSON.stringify(logger.normalizedHistory())).toContain('foundword');
            },
        );

        test('lint --trust-level low --reporter uses a path', async () => {
            const args = ['--trust-level', 'low', '--reporter', silentReporter];
            const result = app.run(getCommander(), argv('lint', ...args, ...sample));
            await expect(result).rejects.toThrow(app.CheckFailed);
            expect(JSON.stringify(logger.normalizedHistory())).not.toContain('foundword');
        });

        test('check reports an unknown CSPELL_TRUST_LEVEL once, not for a file', async () => {
            vi.stubEnv('CSPELL_TRUST_LEVEL', 'high');
            const result = app.run(getCommander(), argv('check', file));
            await expect(result).rejects.toThrow('The environment variable CSPELL_TRUST_LEVEL must be');
        });
    });

    describe('the legacy glob behavior warning', () => {
        test.each`
            flags                            | warns
            ${[]}                            | ${true}
            ${['--no-legacy-glob-behavior']} | ${false}
        `('lint --root with a nested config file without a version $flags', async ({ flags, warns }) => {
            const cmd = argv('lint', '--root', pathFeat('legacy-glob-warning'), ...flags, '--no-progress', '**');
            const result = app.run(getCommander(), cmd);
            await expect(result).rejects.toThrow(app.CheckFailed);
            const output = JSON.stringify(logger.normalizedHistory());
            expect(output.includes('zqxsrc')).toBe(true);
            // `/generated/**` in `sub/cspell.json` misses `sub/generated` while it's relative to the root.
            expect(output.includes('zqxgenerated')).toBe(warns);
            expect(output.split('Use \\"globRoot\\": \\"${root}\\"').length - 1).toBe(warns ? 1 : 0);
            expect(/sub[\\/]+cspell\.json/.test(output)).toBe(warns);
        });
    });

    describe('relative globRoot in a nested config file', () => {
        test.each`
            folder
            ${'dot-config'}
            ${'dot-vscode'}
        `('lint uses a globRoot relative to the config file in $folder', async ({ folder }) => {
            const cmd = argv('lint', '--root', pathFeat('glob-root-nested', folder), '--no-progress', '**');
            const result = app.run(getCommander(), cmd);
            await expect(result).rejects.toThrow(app.CheckFailed);
            const output = JSON.stringify(logger.normalizedHistory());
            expect(output.includes('zqxsrc')).toBe(true);
            expect(output.includes('zqxgenerated')).toBe(false);
            expect(output.includes('zqxoverride')).toBe(false);
        });
    });

    test.each`
        cmdArgs
        ${['--help']}
        ${['--help', '--verbose']}
        ${['--help', '--issue-template']}
        ${['lint', '--help']}
        ${['lint', '--help', '--verbose']}
        ${['lint', '--help', '--issue-template']}
        ${['trace', '--help']}
        ${['init', '--help']}
        ${['suggest', '--help']}
        ${['link', '--help']}
        ${['check', '--help']}
        ${['dictionaries', '--help']}
    `('app help $cmdArgs', async ({ cmdArgs }) => {
        chalk.level = 1;
        const commander = getCommander();
        const result = app.run(commander, argv(...cmdArgs));
        await expect(result).rejects.toThrow('outputHelp');

        expect(error).not.toHaveBeenCalled();
        expect(log).not.toHaveBeenCalled();
        expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();
        expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
    });

    test.each`
        cmdArgs
        ${['lint', '--help']}
        ${['trace', '--help']}
    `('app help $cmdArgs fits in COLUMNS', async ({ cmdArgs }) => {
        vi.stubEnv('COLUMNS', '72');
        const commander = getCommander();
        const result = app.run(commander, argv(...cmdArgs));
        await expect(result).rejects.toThrow('outputHelp');

        const lines = captureStdout.text.map((line) => Util.stripVTControlCharacters(line));
        expect(lines.join('\n')).toContain('Usage: cspell');
        expect(lines.filter((line) => line.length > 72)).toEqual([]);
    });

    test.each`
        msg                         | testArgs                                                              | errorCheck   | eError  | eLog     | eInfo
        ${'issue-4811/#local'}      | ${['-r', pIssues('issue-4811/#local'), '--no-progress', 'README.md']} | ${undefined} | ${true} | ${false} | ${false}
        ${'issue-4811/*/README.md'} | ${['-r', pIssues('issue-4811'), '--no-progress', '*/README.md']}      | ${undefined} | ${true} | ${false} | ${false}
    `('app $msg Expect Error: $errorCheck', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        chalk.level = 1;
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = await asyncResult(app.run(commander, args));
        expect(result).toEqual(errorCheck);

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();
        expect(logger.normalizedHistory()).toMatchSnapshot();
        expect(normalizeOutput(captureStderr.text)).toMatchSnapshot();
    });

    /* cspell:ignore notinanydictionaryx winkelstraat */
    test.each`
        msg                                         | testArgs                                                                                | errorCheck         | eError   | eLog     | eInfo
        ${'trace hello'}                            | ${['trace', 'hello']}                                                                   | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace café'}                             | ${['trace', 'café'.normalize('NFD')]}                                                   | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace hello'}                            | ${['trace', '--locale=en-gb', 'hello']}                                                 | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace help'}                             | ${['trace', '-h']}                                                                      | ${'outputHelp'}    | ${false} | ${false} | ${false}
        ${'trace not-in-any-dictionary'}            | ${['trace', 'notinanydictionaryx']}                                                     | ${app.CheckFailed} | ${true}  | ${true}  | ${false}
        ${'trace missing dictionary'}               | ${['trace', 'hello', '-c', 'samples/cspell-missing-dict.json']}                         | ${app.CheckFailed} | ${true}  | ${true}  | ${false}
        ${'with spelling errors --debug Dutch.txt'} | ${['--relative', '--debug', pathSamples('Dutch.txt')]}                                  | ${app.CheckFailed} | ${true}  | ${true}  | ${true}
        ${'trace flavour'}                          | ${['trace', 'flavour', '-c', pathSamples('.cspell.json')]}                              | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace dict not enabled'}                 | ${['trace', 'winkelstraat', cpFeat('d-trace', 'cspell.config.yaml')]}                   | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace dict enabled'}                     | ${['trace', 'winkelstraat', cpFeat('d-trace', 'cspell.config.yaml'), argDict('words')]} | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace dict blocked'}                     | ${['trace', 'hello', '--no-dictionary=en_us']}                                          | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace with two configs'}                 | ${['trace', 'colour', '--only-found', '-c', multiBase, '-c', multiCi]}                  | ${undefined}       | ${false} | ${true}  | ${false}
        ${'trace with two configs reversed'}        | ${['trace', 'colour', '--only-found', '-c', multiCi, '-c', multiBase]}                  | ${undefined}       | ${false} | ${true}  | ${false}
    `('app $msg Expect Error: $errorCheck', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        chalk.level = 0;
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(captureStdout.text).toMatchSnapshot();
        expect(normalizeLogCalls(log.mock.calls)).toMatchSnapshot();
    });

    test.each`
        msg                                    | testArgs
        ${'trace hello --all'}                 | ${['trace', 'hello', '--all']}
        ${'trace hello --color'}               | ${['trace', 'hello', '--color']}
        ${'trace hello --no-color'}            | ${['trace', 'hello', '--no-color']}
        ${'trace hello --only-found'}          | ${['trace', 'hello', '--only-found']}
        ${'trace café'}                        | ${['trace', 'café'.normalize('NFD')]}
        ${'trace hello --no-dictionary=en_us'} | ${'trace hello --dictionary=en-gb --no-dictionary=en_us'.split(' ')}
        ${'trace hello'}                       | ${['trace', '--locale=en-gb', 'hello']}
        ${'suggest'}                           | ${['suggest', 'café'.normalize('NFD'), '--num-suggestions=1', '--no-include-ties']}
        ${'suggest with two configs'}          | ${['suggest', 'colour', '--num-suggestions=1', '--no-include-ties', '-c', multiBase, '-c', multiCi]}
    `('app trace $msg run with $testArgs', async ({ testArgs }: TestCase) => {
        chalk.level = 0;
        const commander = getCommander();
        const args = argv(...testArgs);
        await app.run(commander, args);
        expect(captureStdout.text).toMatchSnapshot();
        expect(normalizeLogCalls(log.mock.calls)).toMatchSnapshot();
    });

    // cspell:ignore typescriptconfig
    test.skipIf(process.version < 'v22.').each`
        msg                           | testArgs
        ${'trace registered'}        | ${'trace typescriptconfig --config fixtures/features/ts-config/cspell.config.ts --only-found'}
    `('app trace $msg run with $testArgs', async ({ testArgs }) => {
        chalk.level = 0;
        testArgs = typeof testArgs === 'string' ? testArgs.split(' ') : testArgs;
        const commander = getCommander();
        const args = argv(...testArgs);
        await app.run(commander, args);
        expect(captureStdout.text).toMatchSnapshot();
        expect(normalizeLogCalls(log.mock.calls)).toMatchSnapshot();
    });

    test.each`
        testArgs
        ${['dictionaries']}
        ${['dictionaries', '--show-file-types', '--show-locales']}
        ${['dictionaries', '--enabled', '--no-show-location']}
        ${['dictionaries', '--no-enabled', '--no-show-location']}
        ${['dictionaries', '--enabled', '--no-show-location', '--file-type=kotlin', '--show-locales', '--show-file-types']}
        ${['dictionaries', '--enabled', '--no-show-location', '--locale=en-gb']}
        ${['dictionaries', '--enabled', '--no-show-location', '-c', multiBase, '-c', multiCi]}
        ${['dictionaries', '--enabled', '--no-show-location', '-c', multiCi, '-c', multiBase]}
    `('app dictionary $testArgs', async ({ testArgs }: TestCase) => {
        chalk.level = 0;
        const commander = getCommander();
        const args = argv(...testArgs);
        await app.run(commander, args);
        expect(captureStdout.text).toMatchSnapshot();
        expect(normalizeLogCalls(log.mock.calls)).toMatchSnapshot();
    });

    test.each`
        msg              | testArgs                                                 | errorCheck   | eError   | eLog    | eInfo
        ${'link'}        | ${['link']}                                              | ${undefined} | ${false} | ${true} | ${false}
        ${'link ls'}     | ${['link', 'ls']}                                        | ${undefined} | ${false} | ${true} | ${false}
        ${'link list'}   | ${['link', 'list']}                                      | ${undefined} | ${false} | ${true} | ${false}
        ${'link add'}    | ${['link', 'add', 'cspell-dict-cpp/cspell-ext.json']}    | ${undefined} | ${false} | ${true} | ${false}
        ${'link remove'} | ${['link', 'remove', 'cspell-dict-cpp/cspell-ext.json']} | ${undefined} | ${false} | ${true} | ${false}
    `('app $msg', async ({ testArgs, errorCheck, eError, eLog, eInfo }: TestCase) => {
        listGlobalImports.mockImplementation(_listGlobalImports());
        addPathsToGlobalImports.mockImplementation(_addPathsToGlobalImports());
        removePathsFromGlobalImports.mockImplementation(_removePathsFromGlobalImports());
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));

        eError ? expect(error).toHaveBeenCalled() : expect(error).not.toHaveBeenCalled();
        eLog ? expect(log).toHaveBeenCalled() : expect(log).not.toHaveBeenCalled();
        eInfo ? expect(info).toHaveBeenCalled() : expect(info).not.toHaveBeenCalled();

        expect(normalizeOutput(captureStdout.text)).toMatchSnapshot();
    });

    test.each`
        testArgs                                                                                       | stdin         | errorCheck
        ${['sug']}                                                                                     | ${undefined}  | ${'outputHelp'}
        ${['sug', 'mexico', '-d=en-us']}                                                               | ${undefined}  | ${undefined}
        ${['sug', 'mexico', '-d=en_us']}                                                               | ${undefined}  | ${undefined}
        ${['sug', 'mexico', '-d=en-gb']}                                                               | ${undefined}  | ${undefined}
        ${['sug', 'mexico', '-d=en_us', '-v']}                                                         | ${undefined}  | ${undefined}
        ${['sug', '--stdin', '-d=en_us', '-v']}                                                        | ${['mexico']} | ${undefined}
        ${['sug', 'mexico', '-d=en_us', '-v', '--num-suggestions=0']}                                  | ${undefined}  | ${undefined}
        ${['sug', 'dutch', '-d=en_us', '-d=en-gb', '-v', '--num-suggestions=2']}                       | ${undefined}  | ${undefined}
        ${['sug', 'dutch', '--dictionaries=en_us', '--dictionary=en-gb', '-v', '--num-suggestions=2']} | ${undefined}  | ${undefined}
        ${['sug', 'dutch', '--dictionaries=en_us', '-v', '--num-suggestions=2']}                       | ${undefined}  | ${undefined}
        ${['sug', 'dutch', '--dictionaries=en_us', '-v', '--num-suggestions=2']}                       | ${undefined}  | ${undefined}
    `('app suggest $testArgs', async ({ testArgs, errorCheck, stdin }) => {
        chalk.level = 0;
        const values = stdin || [];
        mockCreateInterface.mockReturnValue({
            [Symbol.asyncIterator]: () => mergeAsyncIterables(values),
        } as ReturnType<typeof readline.createInterface>);
        listGlobalImports.mockImplementation(_listGlobalImports());
        addPathsToGlobalImports.mockImplementation(_addPathsToGlobalImports());
        removePathsFromGlobalImports.mockImplementation(_removePathsFromGlobalImports());
        const commander = getCommander();
        const args = argv(...testArgs);
        const result = app.run(commander, args);
        await (!errorCheck ? expect(result).resolves.toBeUndefined() : expect(result).rejects.toThrow(errorCheck));
        expect(captureStdout.text).toMatchSnapshot();
        expect(log.mock.calls.join('\n')).toMatchSnapshot();
        expect(error.mock.calls.join('\n')).toMatchSnapshot();
        expect(mockCreateInterface).toHaveBeenCalledTimes(stdin ? 1 : 0);
    });
});

function _listGlobalImports(): (typeof Link)['listGlobalImports'] {
    return async () => {
        return {
            list: [],
            globalSettings: {},
        };
    };
}

function _addPathsToGlobalImports(): (typeof Link)['addPathsToGlobalImports'] {
    return async (_paths: string[]) => {
        return {
            success: true,
            resolvedSettings: [],
            error: undefined,
        };
    };
}

function _removePathsFromGlobalImports(): (typeof Link)['removePathsFromGlobalImports'] {
    return async (paths: string[]) => {
        return {
            success: true,
            error: undefined,
            removed: paths,
        };
    };
}

type StdoutWrite = typeof process.stdout.write;
type Callback = (err?: Error | null) => void;

function normalizeLogCalls(calls: string[][]): string {
    return normalizeOutput(calls.map((call) => Util.format(...call)));
}

function normalizeOutput(lines: string[]): string {
    return lines.join('\n').replaceAll('\\', '/');
}

function makeLogger() {
    const history: string[] = [];

    function record(prefix: string, ...rest: unknown[]) {
        if (rest.some((r) => r === undefined || (typeof r === 'string' && r.trim() === 'undefined'))) {
            console.error(new Error('undefined in log'));
        }
        const s = Util.format(...rest);
        s.split('\n').forEach((line) => history.push(prefix + '\t' + line));
    }

    function normalizedHistory() {
        let t = history.map((a) => a.replaceAll('\u001B[2K', '').trimEnd()).join('\n');
        t = Util.stripVTControlCharacters(t);
        t = t.replaceAll('\r', '');
        t = t.replace(RegExp(escapeRegExp(projectRootUri.toString()), 'gi'), '.');
        t = t.replace(RegExp(escapeRegExp(projectRoot), 'gi'), '.');
        t = t.replaceAll('\\', '/');
        t = t.replaceAll(/(?<=^info\s+Date:).*$/gm, ' Sat, 03 Apr 2021 11:25:33 GMT');
        t = t.replaceAll(/ +[\d.]+ms\b/g, ' 0.00ms');
        t = t.replaceAll(/\b[\d.]+ms\b/g, '0.00ms');
        t = t.replaceAll(/\b[\d.]+S\b/g, '0.00S');
        t = t.replaceAll(/\|\s+[\d]+\.\d\d\b/g, '| 0.00');

        const m = t.match(/.\[2K/g);
        if (m) {
            console.error('Found: %o', m);
        }

        return t;
    }

    return {
        clear: () => {
            history.length = 0;
            return;
        },
        log: (...params: any[]) => record('log', ...params),
        error: (...params: any[]) => record('error', ...params),
        info: (...params: any[]) => record('info', ...params),
        history,
        normalizedHistory,
    };
}

function escapeRegExp(s: string): string {
    return s.replaceAll(/[$()*+.?[\\\]^{|}]/g, '\\$&').replaceAll('-', '\\x2d');
}

async function asyncResult<T>(p: Promise<T>): Promise<T | Error> {
    try {
        return await p;
    } catch (e) {
        return e as Error;
    }
}

// cspell:ignore colour
