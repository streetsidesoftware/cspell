import { Command } from 'commander';
import { describe, expect, test } from 'vitest';

import { crOpt, dropDefaults } from './commandHelpers.js';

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
