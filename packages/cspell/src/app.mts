import type { Command } from 'commander';
import { program } from 'commander';
import { satisfies as semverSatisfies } from 'semver';

import { commandCheck } from './commandCheck.js';
import { commandDictionaries } from './commandDictionaries.js';
import { commandInit } from './commandInit.js';
import { commandLink } from './commandLink.js';
import { commandLint, lintHelpForProgram } from './commandLint.js';
import { commandSuggestion } from './commandSuggestion.js';
import { commandTrace } from './commandTrace.js';
import { console } from './console.js';
import { addGlobalOptionsAndHooks, addGlobalOptionsToAction } from './globalOptions.js';
import { npmPackage } from './pkgInfo.js';
import { applicationAssert, CheckFailed, ConfigReadError } from './util/errors.js';
import { getOutputWidth } from './util/outputWidth.js';

export type { LinterCliOptions as Options } from './options.js';
export { ApplicationError, CheckFailed } from './util/errors.js';

export async function run(command?: Command, argv?: string[]): Promise<void> {
    const prog = command || program;
    const args = argv || process.argv;

    prog.exitOverride();
    prog.configureOutput({
        getOutHelpWidth: () => getOutputWidth(process.stdout) ?? 80,
        getErrHelpWidth: () => getOutputWidth(process.stderr) ?? 80,
    });
    // Commander stops wrapping when the description column is under 40 wide; that is too wide for narrow output.
    prog.configureHelp({ minWidthToWrap: 20 });

    prog.version(npmPackage.version).description('Spelling Checker for Code').name('cspell');

    applicationAssert(
        semverSatisfies(process.versions.node, npmPackage.engines.node),
        `Unsupported NodeJS version (${process.versions.node}); ${npmPackage.engines.node} is required`,
    );

    const lintCommand = addGlobalOptionsToAction(commandLint(prog, { isDefault: true }));
    prog.addHelpText('after', (context) => lintHelpForProgram(context, lintCommand));
    addGlobalOptionsToAction(commandTrace(prog));
    addGlobalOptionsToAction(commandCheck(prog));
    addGlobalOptionsToAction(commandSuggestion(prog));
    addGlobalOptionsToAction(commandInit(prog));
    commandLink(prog);
    addGlobalOptionsToAction(commandDictionaries(prog));

    addGlobalOptionsAndHooks(prog);

    prog.exitOverride();
    try {
        await prog.parseAsync(args);
    } catch (e) {
        if (!(e instanceof ConfigReadError)) throw e;
        e.errors.forEach((error) => console.error('Configuration Error:', error.message));
        throw new CheckFailed('Configuration Error', 1);
    }
}
