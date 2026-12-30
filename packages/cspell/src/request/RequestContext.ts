import { toFileDirURL } from '@cspell/url';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { FolderLookup } from '../files/index.js';
import { createFolderLookup } from '../files/index.js';
import type { ConfigTrustLevel } from '../options.js';
import { applicationAssert } from '../util/errors.js';
import { determineTrustLevel } from './trustLevel.js';

/**
 * What one API request, such as a call to `lint`, sets for loading its config files.
 *
 * It holds only plain values, which can be copied to another thread. A `URL` can't be, so the root is an href.
 */
export interface RequestContext {
    /** The root folder: the specified root, or else the current folder. */
    readonly rootHref: string;
    /** The root was specified, with `--root` or `CSPELL_ROOT`. */
    readonly isRootSpecified: boolean;
    readonly legacyGlobBehavior: boolean | undefined;
    readonly envSubstitution: boolean | undefined;
    /** The lower of `--trust-level` and `CSPELL_TRUST_LEVEL`. */
    readonly trustLevel: ConfigTrustLevel;
}

/**
 * The command-line options that set the context.
 */
export interface RequestContextOptions {
    readonly root?: string | undefined;
    readonly legacyGlobBehavior?: boolean | undefined;
    readonly envSubstitution?: boolean | undefined;
    readonly trustLevel?: ConfigTrustLevel | undefined;
}

/**
 * Create the context of a request.
 *
 * The root is looked up on disk, and must be an existing folder.
 */
export async function createRequestContext(
    options: RequestContextOptions = {},
    lookup: FolderLookup = createFolderLookup(),
): Promise<RequestContext> {
    const root = determineRoot(options.root);
    const rootFolder = await lookup.find(root ?? process.cwd());
    applicationAssert(rootFolder, 'The root, specified with --root or CSPELL_ROOT, must be an existing folder.');
    return {
        rootHref: toFileDirURL(rootFolder).href,
        isRootSpecified: root !== undefined,
        legacyGlobBehavior: options.legacyGlobBehavior,
        envSubstitution: options.envSubstitution,
        trustLevel: determineTrustLevel(options.trustLevel),
    };
}

/**
 * Determine the specified root: `--root`, or else `CSPELL_ROOT`.
 *
 * It's `undefined` when neither is set. An empty value counts as not set.
 */
export function determineRoot(rootOption: string | undefined): string | undefined {
    return rootOption || getEnvironmentVariable(environmentKeys.CSPELL_ROOT) || undefined;
}
