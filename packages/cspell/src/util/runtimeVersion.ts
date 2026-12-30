import { satisfies as semverSatisfies } from 'semver';

import { npmPackage } from '../pkgInfo.js';
import { applicationAssert } from './errors.js';

/**
 * Stop with a message when the Node.js version is too old.
 *
 * Deno and Bun are not checked. Their `versions.node` is only a compatibility version: it doesn't say whether cspell can
 * run there.
 */
export function assertSupportedRuntime(versions: NodeJS.ProcessVersions): void {
    if (versions.deno || versions.bun) return;

    applicationAssert(
        semverSatisfies(versions.node, npmPackage.engines.node, { includePrerelease: true }),
        `Unsupported NodeJS version (${versions.node}); ${npmPackage.engines.node} is required`,
    );
}
