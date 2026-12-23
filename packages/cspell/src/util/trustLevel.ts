import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { ConfigTrustLevel } from '../options.js';
import { applicationAssert } from './errors.js';

/** From the least trust to the most. */
const levels: readonly ConfigTrustLevel[] = ['zero', 'low', 'full'];

/** The values accepted on the command line and in the environment. */
const levelNames: ReadonlyMap<string, ConfigTrustLevel> = new Map([
    ['full', 'full'],
    ['low', 'low'],
    ['zero', 'zero'],
    ['none', 'zero'],
    ['0', 'zero'],
]);

/** What a level must be, for the error messages. */
export const trustLevelRule = 'must be "full", "low", or "zero".';

/**
 * Work out the trust level of a run.
 *
 * `CSPELL_TRUST_LEVEL` is read first. When it is set, the given level can only lower it.
 * @param given - the level from the command line or the API.
 */
export function resolveTrustLevel(given: ConfigTrustLevel | undefined): ConfigTrustLevel {
    applicationAssert(given === undefined || levels.includes(given), `The trust level ${trustLevelRule}`);
    const fromEnv = trustLevelFromEnvironment();
    if (!given || !fromEnv) return given ?? fromEnv ?? 'full';
    return levels.indexOf(given) < levels.indexOf(fromEnv) ? given : fromEnv;
}

/**
 * Find a level by a name accepted on the command line and in the environment.
 */
export function parseTrustLevel(name: string): ConfigTrustLevel | undefined {
    return levelNames.get(name);
}

function trustLevelFromEnvironment(): ConfigTrustLevel | undefined {
    const value = getEnvironmentVariable(environmentKeys.CSPELL_TRUST_LEVEL);
    // An empty environment variable counts as unset.
    if (!value) return undefined;
    const level = parseTrustLevel(value);
    applicationAssert(level, `The environment variable CSPELL_TRUST_LEVEL ${trustLevelRule}`);
    return level;
}
