import { fileURLToPath } from 'node:url';

import { Command } from 'commander';
import { describe, expect, test, vi } from 'vitest';

import { crOpt, dropDefaults, reportUnreadableConfigFiles } from './commandHelpers.js';

describe('dropDefaults', () => {
    function parse(args: string[]): Record<string, unknown> {
        const command = new Command()
            .exitOverride()
            .addOption(crOpt('--strategy <name>', 'Strategy.').default('content'))
            .addOption(crOpt('--level <n>', 'Level.').default('1'))
            .option('--no-summary', 'No summary.');
        command.parse(args, { from: 'user' });
        return dropDefaults(command, command.opts(), ['strategy']);
    }

    test.each`
        args                                | expected
        ${[]}                               | ${{ level: '1', summary: true }}
        ${['--strategy', 'content']}        | ${{ strategy: 'content', level: '1', summary: true }}
        ${['--strategy', 'metadata']}       | ${{ strategy: 'metadata', level: '1', summary: true }}
        ${['--level', '2', '--no-summary']} | ${{ level: '2', summary: false }}
    `('$args', ({ args, expected }) => {
        expect(parse(args)).toEqual(expected);
    });
});

describe('reportUnreadableConfigFiles', () => {
    test('accepts no config, a readable file, and an already loaded config', () => {
        expect(reportUnreadableConfigFiles(undefined)).toBe(true);
        expect(reportUnreadableConfigFiles([fileURLToPath(import.meta.url)])).toBe(true);
        expect(reportUnreadableConfigFiles({ url: 'file:///already/loaded.json' })).toBe(true);
    });

    test('reports a config file that cannot be read', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(reportUnreadableConfigFiles(['./does-not-exist.json'])).toBe(false);
        expect(error).toHaveBeenCalledWith('Configuration Error: Failed to read config file: "./does-not-exist.json"');
        error.mockRestore();
    });

    test('reports every unreadable file it was given', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(reportUnreadableConfigFiles(['./missing-a.json', './missing-b.json'])).toBe(false);
        expect(error).toHaveBeenCalledTimes(2);
        error.mockRestore();
    });
});
