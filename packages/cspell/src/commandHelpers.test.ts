import { Command } from 'commander';
import { describe, expect, test } from 'vitest';

import { crOpt, dropShownDefaults, showDefault } from './commandHelpers.js';

describe('dropShownDefaults', () => {
    function parse(args: string[]): Record<string, unknown> {
        const command = new Command()
            .exitOverride()
            .addOption(showDefault(crOpt('--strategy <name>', 'Strategy.'), 'content'))
            .addOption(crOpt('--level <n>', 'Level.').default('1'))
            .option('--no-summary', 'No summary.');
        command.parse(args, { from: 'user' });
        return dropShownDefaults(command, command.opts());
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
