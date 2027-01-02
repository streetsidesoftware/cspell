import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { promisify } from 'node:util';

import { Command } from 'commander';
import { cspellConfigFileSchema } from 'cspell-config-lib';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { createTempFolder, pathPackageRoot } from '../test/test.helper.js';
import { commandInit } from './commandInit.js';

const execFileAsync = promisify(execFile);

const oldSchema = 'https://example.com/old.schema.json';
const yamlSchemaComment = `# yaml-language-server: $schema=${cspellConfigFileSchema}`;

describe('cspell init', () => {
    let tempDir: string;

    beforeEach(async () => {
        tempDir = await createTempFolder(import.meta.url);
    });

    afterEach(async () => {
        await fs.rm(tempDir, { recursive: true, force: true });
    });

    async function init(fileName: string, ...args: string[]): Promise<string> {
        const filePath = path.join(tempDir, fileName);
        const format = path.extname(fileName).slice(1);
        await runInit('-o', filePath, '--format', format, ...args);
        return fs.readFile(filePath, 'utf8');
    }

    async function writeConfig(fileName: string, content: string): Promise<void> {
        await fs.writeFile(path.join(tempDir, fileName), content);
    }

    test.each`
        args               | expected
        ${[]}              | ${cspellConfigFileSchema}
        ${['--schema']}    | ${cspellConfigFileSchema}
        ${['--no-schema']} | ${undefined}
    `('new JSON file $args', async ({ args, expected }) => {
        const content = await init('cspell.json', ...args);
        expect(JSON.parse(content).$schema).toBe(expected);
    });

    test.each`
        args               | expected
        ${[]}              | ${undefined}
        ${['--schema']}    | ${cspellConfigFileSchema}
        ${['--no-schema']} | ${undefined}
    `('existing JSON file without a schema $args', async ({ args, expected }) => {
        await writeConfig('cspell.json', '{ "words": ["one"] }\n');
        const content = await init('cspell.json', ...args);
        expect(JSON.parse(content).$schema).toBe(expected);
        expect(JSON.parse(content).words).toEqual(['one']);
    });

    test.each`
        args               | expected
        ${[]}              | ${oldSchema}
        ${['--schema']}    | ${cspellConfigFileSchema}
        ${['--no-schema']} | ${oldSchema}
    `('existing JSON file with a schema $args', async ({ args, expected }) => {
        await writeConfig('cspell.json', JSON.stringify({ $schema: oldSchema }));
        const content = await init('cspell.json', ...args);
        expect(JSON.parse(content).$schema).toBe(expected);
    });

    test.each`
        args               | expected
        ${[]}              | ${true}
        ${['--no-schema']} | ${false}
    `('new YAML file $args', async ({ args, expected }) => {
        const content = await init('cspell.config.yaml', ...args);
        expect(content.includes(yamlSchemaComment)).toBe(expected);
    });

    test.each`
        args            | expected
        ${[]}           | ${false}
        ${['--schema']} | ${true}
    `('existing YAML file without a schema $args', async ({ args, expected }) => {
        await writeConfig('cspell.config.yaml', 'words:\n  - one\n');
        const content = await init('cspell.config.yaml', ...args);
        expect(content.includes(yamlSchemaComment)).toBe(expected);
    });

    async function initConfig(fileName: string, ...args: string[]): Promise<string> {
        const filePath = path.join(tempDir, fileName);
        await runInit('--config', filePath, ...args);
        return fs.readFile(filePath, 'utf8');
    }

    const newFileSettings = { $schema: cspellConfigFileSchema, version: '0.2', language: 'en' };

    test.each`
        fileName
        ${'cspell.json'}
        ${'cspell.jsonc'}
    `('new $fileName with --config', async ({ fileName }) => {
        expect(JSON.parse(await initConfig(fileName, '--no-comments'))).toEqual(newFileSettings);
    });

    test('new JSON file with --output and the default format', async () => {
        const filePath = path.join(tempDir, 'cspell.json');
        await runInit('--output', filePath);
        expect(JSON.parse(await fs.readFile(filePath, 'utf8'))).toEqual(newFileSettings);
    });

    test('existing JSON file only changes what was asked for', async () => {
        await writeConfig('cspell.json', '{ "words": ["one"] }\n');
        expect(JSON.parse(await initConfig('cspell.json'))).toEqual({ words: ['one'] });
        expect(JSON.parse(await initConfig('cspell.json', '--locale', 'en-GB'))).toEqual({
            words: ['one'],
            language: 'en-GB',
        });
    });

    test('existing YAML file is unchanged', async () => {
        const content = 'words:\n  - one\n';
        await writeConfig('cspell.config.yaml', content);
        expect(await initConfig('cspell.config.yaml')).toBe(content);
    });

    test('existing file with no settings is initialized', async () => {
        await writeConfig('cspell.json', '{}\n');
        expect(JSON.parse(await initConfig('cspell.json'))).toEqual(newFileSettings);
    });

    test('package.json without a cspell section gets one', async () => {
        await writeConfig('package.json', '{ "name": "sample" }\n');
        expect(JSON.parse(await initConfig('package.json'))).toEqual({
            name: 'sample',
            cspell: { version: '0.2', language: 'en' },
        });
    });

    test('package.json with a cspell section is unchanged', async () => {
        const packageJson = { name: 'sample', cspell: { words: ['one'] } };
        await writeConfig('package.json', JSON.stringify(packageJson));
        expect(JSON.parse(await initConfig('package.json'))).toEqual(packageJson);
    });

    test.each`
        option        | url
        ${'--config'} | ${'https://['}
        ${'--config'} | ${'http://'}
        ${'--output'} | ${'https://['}
        ${'--output'} | ${'http://'}
    `('malformed URL $url with $option prints only the message', async ({ option, url }) => {
        const result = runBin('--stdout', option, url);
        await expect(result).rejects.toMatchObject({
            code: 1,
            stdout: `Invalid config file URL: "${url}"\n`,
            stderr: '',
        });
    });

    test.each`
        option        | url
        ${'--config'} | ${'https://example.com/cspell.json'}
        ${'--config'} | ${'https://example.com/cspell.config.yaml'}
        ${'--config'} | ${'https://example.com/package.json'}
        ${'--output'} | ${'https://example.com/cspell.json'}
        ${'--output'} | ${'https://example.com/cspell.config.yaml'}
    `('readonly URL $url with $option prints only the message', async ({ option, url }) => {
        await expect(runBin(option, url)).rejects.toMatchObject({
            code: 1,
            stdout: `Config file is readonly: ${url}\n`,
            stderr: '',
        });
    });

    test('readonly URL is shown without its user name, password, query and fragment', async () => {
        const url = 'https://user:password@example.com/cspell.json?token=abc#fragment';
        await expect(runBin('--config', url)).rejects.toMatchObject({
            code: 1,
            stdout: 'Config file is readonly: https://example.com/cspell.json\n',
            stderr: '',
        });
    });

    test.each`
        args                                                         | expected
        ${['--import', './missing.json']}                            | ${'Cannot resolve import: ./missing.json'}
        ${['--import', './file.txt/config.json']}                    | ${'Cannot resolve import: ./file.txt/config.json'}
        ${['--import', 'https://[']}                                 | ${'Cannot resolve import: https://['}
        ${['--import', 'file:///a%2Fb/cspell.json']}                 | ${'Cannot resolve import: file:///a%2Fb/cspell.json'}
        ${['--config', 'file:///a%2Fb/cspell.json']}                 | ${'Invalid config file URL: "file:///a%2Fb/cspell.json"'}
        ${['--output', 'file:///a%2Fb/cspell.json']}                 | ${'Invalid config file URL: "file:///a%2Fb/cspell.json"'}
        ${['--config', 'broken.json']}                               | ${/^Unable to parse config file: ".*broken\.json"$/}
        ${['--config', 'broken.yaml']}                               | ${/^Unable to parse config file: ".*broken\.yaml"$/}
        ${['--config', 'cspell.config.mjs']}                         | ${/^Unable to parse config file: ".*cspell\.config\.mjs"$/}
        ${['--config', 'package.json']}                              | ${/^Failed to read config file: ENOENT: .*package\.json'$/}
        ${['--config', 'folder.json']}                               | ${/^Failed to read config file: E\w+: /}
        ${['--config', './file.txt/cspell.json']}                    | ${/^Failed to initialize config file: E\w+: .*file\.txt.*'$/}
        ${['--config', 'readonly.json', '--locale', 'en']}           | ${/^Failed to initialize config file: Config file is readonly: .*readonly\.json$/}
        ${['--config', 'wrong-type.json', '--dictionary', 'css']}    | ${'The `dictionaries` setting must be a list of strings.'}
        ${['--config', 'wrong-type.yaml', '--dictionary', 'css']}    | ${'The `dictionaries` setting must be a list of strings.'}
        ${['--config', 'wrong-type.yaml', '--import', './file.txt']} | ${'The `import` setting must be a string or a list of strings.'}
    `('$args prints only the message', async ({ args, expected }) => {
        await writeConfig('file.txt', '');
        await writeConfig('broken.json', '{ broken');
        await writeConfig('broken.yaml', 'words: [\n');
        await writeConfig('readonly.json', '{ "readonly": true }');
        await writeConfig('wrong-type.json', '{ "dictionaries": "en" }');
        await writeConfig('wrong-type.yaml', 'dictionaries: en\nimport: { a: b }\n');
        await fs.mkdir(path.join(tempDir, 'folder.json'));

        const error = await runBin(...args).catch((e) => e);
        expect(error).toMatchObject({ code: 1, stderr: '' });
        expect(error.stdout.trimEnd()).toEqual(
            typeof expected === 'string' ? expected : expect.stringMatching(expected),
        );
    });

    test('broken YAML is not changed', async () => {
        await writeConfig('broken.yaml', 'words: [\n');
        await expect(runBin('--config', 'broken.yaml')).rejects.toThrow();
        expect(await fs.readFile(path.join(tempDir, 'broken.yaml'), 'utf8')).toBe('words: [\n');
    });

    // Windows has no write-only files, and root can read every file.
    test.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
        'a config file that cannot be read is not changed',
        async () => {
            const content = '{ "words": ["keep"] }';
            const filename = path.join(tempDir, 'unreadable.json');
            await writeConfig('unreadable.json', content);
            await fs.chmod(filename, 0o200);
            await expect(runBin('--config', 'unreadable.json')).rejects.toMatchObject({
                code: 1,
                stdout: expect.stringMatching(/^Failed to read config file: EACCES: .*unreadable\.json'\n$/),
                stderr: '',
            });
            await fs.chmod(filename, 0o600);
            expect(await fs.readFile(filename, 'utf8')).toBe(content);
        },
    );

    function runBin(...args: string[]) {
        return execFileAsync(process.execPath, [path.join(pathPackageRoot, 'bin.mjs'), 'init', ...args], {
            cwd: tempDir,
        });
    }

    describe('without a path', () => {
        const codeConfig = 'export default { words: ["one"] };\n';

        async function initHere(...args: string[]): Promise<void> {
            await runBin(...args);
        }

        function readHere(fileName: string): Promise<string> {
            return fs.readFile(path.join(tempDir, fileName), 'utf8');
        }

        async function writeHere(fileName: string, content: string): Promise<void> {
            await fs.mkdir(path.dirname(path.join(tempDir, fileName)), { recursive: true });
            await writeConfig(fileName, content);
        }

        test('creates the default file when there is no config', async () => {
            await initHere();
            expect(await fs.readdir(tempDir)).toEqual(['cspell.config.yaml']);
        });

        test.each`
            fileName
            ${'cspell.json'}
            ${'.cspell.config.yaml'}
            ${'.vscode/cspell.json'}
            ${'.config/cspell.yaml'}
        `('updates $fileName', async ({ fileName }) => {
            await writeHere(fileName, '{ "words": ["one"] }\n');
            await initHere('--locale', 'en-GB');
            expect(await readHere(fileName)).toContain('en-GB');
            expect(await fs.readdir(tempDir)).not.toContain('cspell.config.yaml');
        });

        test('updates the file cspell would load', async () => {
            await writeHere('cspell.json', '{ "words": ["one"] }\n');
            await writeHere('cspell.config.yaml', 'words:\n  - two\n');
            await initHere('--locale', 'en-GB');
            expect(await readHere('cspell.json')).toContain('en-GB');
            expect(await readHere('cspell.config.yaml')).not.toContain('en-GB');
        });

        test('package.json counts only with a cspell section', async () => {
            await writeHere('package.json', '{ "name": "sample" }\n');
            await initHere();
            expect(JSON.parse(await readHere('package.json'))).toEqual({ name: 'sample' });
            expect(await readHere('cspell.config.yaml')).toContain('version');

            await fs.rm(path.join(tempDir, 'cspell.config.yaml'));
            await writeHere('package.json', '{ "name": "sample", "cspell": { "words": ["one"] } }\n');
            await initHere('--locale', 'en-GB');
            expect(JSON.parse(await readHere('package.json')).cspell.language).toBe('en-GB');
            expect(await fs.readdir(tempDir)).toEqual(['package.json']);
        });

        test.each`
            args                      | fileName
            ${['--output', 'o.json']} | ${'o.json'}
            ${['--format', 'jsonc']}  | ${'cspell.jsonc'}
        `('$args creates a new file', async ({ args, fileName }) => {
            await writeHere('cspell.json', '{ "words": ["one"] }\n');
            await initHere(...args);
            expect(await readHere('cspell.json')).toBe('{ "words": ["one"] }\n');
            expect(await readHere(fileName)).toContain('version');
        });

        test('writes nothing for a code config when no change is requested', async () => {
            await writeHere('cspell.config.mjs', codeConfig);
            await initHere();
            expect(await fs.readdir(tempDir)).toEqual(['cspell.config.mjs']);
        });

        test('imports a code config into a new file with only what was asked for', async () => {
            await writeHere('cspell.config.mjs', codeConfig);
            await initHere('--locale', 'en-GB', '--no-comments');
            expect(await readHere('cspell.config.mjs')).toBe(codeConfig);
            expect(await readHere('cspell.config.yaml')).toBe(
                'language: en-GB\n' + 'import:\n' + '  - ./cspell.config.mjs\n',
            );
        });

        test('imports a code config in a subfolder', async () => {
            await writeHere('.config/cspell.config.ts', 'export default {};\n');
            await initHere('--schema');
            const content = await readHere('cspell.config.yaml');
            expect(content).toContain(yamlSchemaComment);
            expect(content).toContain('- ./.config/cspell.config.ts');
            expect(content).not.toContain('version');
        });
    });
});

async function runInit(...args: string[]): Promise<void> {
    const prog = new Command();
    commandInit(prog);
    await prog.parseAsync(['init', ...args], { from: 'user' });
}
