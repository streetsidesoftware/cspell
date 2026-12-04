import type { CSpellUserSettings, DictionaryDefinition, ReporterSettings } from '@cspell/cspell-types';

import type { EnvVariableProblem } from '../../../util/resolveFile.js';
import { findEnvVariableProblem } from '../../../util/resolveFile.js';
import type { OptionalOrUndefined } from '../../../util/types.js';

export type SettingsWithPaths = OptionalOrUndefined<
    Pick<CSpellUserSettings, 'dictionaryDefinitions' | 'languageSettings' | 'overrides' | 'reporters'>
>;

/**
 * Find the first `${env:NAME}` that can't be filled in, in the dictionary paths and reporters of a config file.
 */
export function findSettingsEnvVariableProblem(settings: SettingsWithPaths): EnvVariableProblem | undefined {
    for (const filename of settingsPaths(settings)) {
        const problem = findEnvVariableProblem(filename);
        if (problem) return problem;
    }
    return undefined;
}

/**
 * Leave out the reporters with a `${env:NAME}` that can't be filled in, since they can't be found.
 */
export function reportersWithoutEnvVariableProblems(reporters: ReporterSettings[]): ReporterSettings[] {
    return reporters.filter((reporter) => !findEnvVariableProblem(reporterName(reporter)));
}

function* settingsPaths(settings: SettingsWithPaths): Iterable<string> {
    yield* dictionaryPaths(settings.dictionaryDefinitions);
    for (const languageSetting of settings.languageSettings ?? []) {
        yield* dictionaryPaths(languageSetting.dictionaryDefinitions);
    }
    for (const override of settings.overrides ?? []) {
        yield* dictionaryPaths(override.dictionaryDefinitions);
        for (const languageSetting of override.languageSettings ?? []) {
            yield* dictionaryPaths(languageSetting.dictionaryDefinitions);
        }
    }
    for (const reporter of settings.reporters ?? []) {
        yield reporterName(reporter);
    }
}

function* dictionaryPaths(defs: DictionaryDefinition[] | undefined): Iterable<string> {
    for (const def of defs ?? []) {
        const paths: { path?: string | undefined; file?: string | undefined; btrie?: string | undefined } = def;
        if (paths.path) yield paths.path;
        if (paths.file) yield paths.file;
        if (paths.btrie) yield paths.btrie;
    }
}

/**
 * The reporter's module name. An invalid reporter has none; loading the reporters reports it.
 */
function reporterName(reporter: ReporterSettings): string {
    if (typeof reporter === 'string') return reporter;
    return Array.isArray(reporter) && typeof reporter[0] === 'string' ? reporter[0] : '';
}
