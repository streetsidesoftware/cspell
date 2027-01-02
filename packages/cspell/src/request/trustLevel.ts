import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { ConfigTrustLevel } from '../options.js';
import { applicationAssert } from '../util/errors.js';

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
 * Determine the trust level of a request.
 *
 * `CSPELL_TRUST_LEVEL` sets the highest level, or else it's `full`. The option can only lower it.
 */
export function determineTrustLevel(option: ConfigTrustLevel | undefined): ConfigTrustLevel {
    const highest = trustLevelFromEnvironment() ?? 'full';
    if (option === undefined) return highest;
    applicationAssert(levels.includes(option), `The trust level ${trustLevelRule}`);
    return levels.indexOf(option) < levels.indexOf(highest) ? option : highest;
}

/**
 * Stop the request when Yarn Plug'n'Play is active and the level is below `full`.
 *
 * Once active, Plug'n'Play stays active until the process ends. An earlier request can have activated it.
 */
export function assertPnPIsAllowed(trustLevel: ConfigTrustLevel): void {
    applicationAssert(
        trustLevel === 'full' || !process.versions.pnp,
        `Yarn Plug'n'Play is active. It can't be used at the trust level "${trustLevel}".`,
    );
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
