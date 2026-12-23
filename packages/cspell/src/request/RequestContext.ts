import { toFileDirURL } from '@cspell/url';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import { applicationAssert } from '../util/errors.js';
import type { FolderLookup } from '../util/folderOnDisk.js';
import { createFolderLookup } from '../util/folderOnDisk.js';

/**
 * What one API request, such as a call to `lint`, sets for loading its config files.
 *
 * It holds only plain values, which can be copied to another thread. A `URL` can't be, so the root is an href.
 */
export interface RequestContext {
    /** The root folder: the given root, or else the current folder. */
    readonly rootHref: string;
    /** The root was given, with `--root` or `CSPELL_ROOT`. */
    readonly isRootGiven: boolean;
    readonly legacyGlobBehavior: boolean | undefined;
    readonly envSubstitution: boolean | undefined;
}

/**
 * The command-line options that set the context.
 */
export interface RequestContextOptions {
    readonly root?: string | undefined;
    readonly legacyGlobBehavior?: boolean | undefined;
    readonly envSubstitution?: boolean | undefined;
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
    const givenRoot = getGivenRoot(options.root);
    const root = await lookup.find(givenRoot ?? process.cwd());
    applicationAssert(root, 'The root, given with --root or CSPELL_ROOT, must be an existing folder.');
    return {
        rootHref: toFileDirURL(root).href,
        isRootGiven: givenRoot !== undefined,
        legacyGlobBehavior: options.legacyGlobBehavior,
        envSubstitution: options.envSubstitution,
    };
}

/**
 * The root as the user gave it: `--root`, or else `CSPELL_ROOT`. An empty value counts as not given.
 */
export function getGivenRoot(rootOption: string | undefined): string | undefined {
    return rootOption || getEnvironmentVariable(environmentKeys.CSPELL_ROOT) || undefined;
}
