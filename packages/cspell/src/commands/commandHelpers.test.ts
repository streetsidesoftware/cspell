import { Command } from 'commander';
import { describe, expect, test } from 'vitest';

import { createNestedHelp, crOpt, dropDefaults, formatOptionGroups } from './commandHelpers.js';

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

describe('formatOptionGroups', () => {
    function sampleCommand(): Command {
        return new Command()
            .optionsGroup('First:')
            .option('--one', 'One.')
            .addOption(crOpt('--hidden', 'Hidden.').hideHelp())
            .optionsGroup('Second:')
            .option('--two', 'Two.');
    }

    test('lists the options under their group headings, indented below the section heading', () => {
        const command = sampleCommand();
        const helper = createNestedHelp(command, 80);
        const options = command.options.filter((opt) => !opt.hidden);
        expect(formatOptionGroups(helper, command, 'Section:', options, 8)).toEqual([
            'Section:',
            '  First:',
            '    --one     One.',
            '  Second:',
            '    --two     Two.',
        ]);
    });

    test('leaves out the groups that have none of the options', () => {
        const command = sampleCommand();
        const helper = createNestedHelp(command, 80);
        const options = command.options.filter((opt) => opt.hidden);
        expect(formatOptionGroups(helper, command, 'Hidden:', options, 8)).toEqual([
            'Hidden:',
            '  First:',
            '    --hidden  Hidden.',
        ]);
    });

    test('wraps the lines to fit the width with the extra indent', () => {
        const description = 'word '.repeat(30).trim();
        const command = new Command().optionsGroup('Group:').option('--long', description);
        const helper = createNestedHelp(command, 60);
        expect(formatOptionGroups(helper, command, 'Section:', [...command.options], 6)).toEqual([
            'Section:',
            '  Group:',
            '    --long  word word word word word word word word word',
            '            word word word word word word word word word',
            '            word word word word word word word word word',
            '            word word word',
        ]);
    });
});

describe('Validate commander assumptions', () => {
    test('groupItems orders the groups by their first option, hidden options included', () => {
        const command = new Command()
            .addOption(crOpt('--a', 'A.').helpGroup('Second:').hideHelp())
            .addOption(crOpt('--b', 'B.').helpGroup('First:'))
            .addOption(crOpt('--c', 'C.').helpGroup('Second:'));
        const help = command.createHelp();
        const visible = command.options.filter((opt) => !opt.hidden);
        const groups = help.groupItems([...command.options], visible, (opt) => opt.helpGroupHeading ?? 'Options:');
        expect([...groups].map(([heading, options]) => [heading, options.map((opt) => opt.long)])).toEqual([
            ['Second:', ['--c']],
            ['First:', ['--b']],
        ]);
    });

    test('optionsGroup sets the heading of each option added after it, unless the option sets its own', () => {
        const command = new Command()
            .optionsGroup('First:')
            .option('--one', 'One.')
            .addOption(crOpt('--own', 'Own.').helpGroup('Own:'))
            .option('--two', 'Two.');
        expect(command.options.map((opt) => opt.helpGroupHeading)).toEqual(['First:', 'Own:', 'First:']);
    });

    test('the built-in help option has no heading, so help shows it under "Options:"', () => {
        const command = new Command().optionsGroup('First:').option('--one', 'One.');
        const help = command.createHelp();
        const helpOption = help.visibleOptions(command).find((opt) => opt.long === '--help');
        expect(helpOption).toBeDefined();
        expect(helpOption?.helpGroupHeading).toBeUndefined();
    });

    test('formatItem indents each item by 2 spaces', () => {
        const command = new Command();
        const help = command.createHelp();
        expect(help.formatItem('--x', 4, 'X.', help)).toBe('  --x   X.');
    });
});
