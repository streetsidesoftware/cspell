import type { Command } from 'commander';

import type { UpdateConfigOptions } from '../config/index.js';
import { updateConfig } from '../config/index.js';
import { collect, crOpt } from './commandHelpers.js';

export function commandConfig(prog: Command): Command {
    const command = prog
        .command('config')
        .description('Update a CSpell configuration file.')
        .option('-c, --config <file>', 'Path to the CSpell configuration file.')
        .option('--import <path|package>', 'Import a configuration file or dictionary package.', collect)
        .option('--locale <locale>', 'Define the locale to use when spell checking (e.g., en, en-US, de).')
        .addOption(crOpt('--dictionary <dictionary>', 'Enable a dictionary.', collect).default(undefined))
        .addOption(crOpt('--comments', 'Add comments to the config file.').default(undefined).hideHelp())
        .option('--no-comments', 'Do not add comments to the config file.')
        .action((options: UpdateConfigOptions) => {
            return updateConfig(options);
        });

    return command;
}
