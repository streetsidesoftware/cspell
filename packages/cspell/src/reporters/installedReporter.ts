import { importResolveModuleName } from '@cspell/dynamic-import';

import { pkgDir } from '../pkgInfo.js';

/** The name of a package, without a path into it. */
const regExpPackageName = /^(?:@[\w~-][\w.~-]*\/)?[\w~-][\w.~-]*$/;

/**
 * Find a reporter that is installed with cspell. It's looked up from cspell's own folder, never from the current folder.
 * @param reporter - `default`, or the name of a package.
 * @returns `default`, or the URL of the package's entry file. It's `undefined` when the package isn't found, or when
 *   `reporter` is a path or a URL.
 */
export function findInstalledReporter(reporter: string): string | undefined {
    if (reporter === 'default') return reporter;
    if (!regExpPackageName.test(reporter)) return undefined;
    try {
        return importResolveModuleName(reporter, [pkgDir]).href;
    } catch {
        return undefined;
    }
}
