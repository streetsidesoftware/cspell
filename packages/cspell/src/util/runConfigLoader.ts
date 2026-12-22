import type { ConfigLoaderContext, IConfigLoader } from 'cspell-lib';
import { createConfigLoader, getDefaultConfigLoader } from 'cspell-lib';

/**
 * A config loader for one run of a command. Declare it with `using`, so it is disposed when the run ends.
 */
export interface RunConfigLoader extends IConfigLoader, Disposable {}

/**
 * Create the config loader for a run.
 *
 * It shares nothing with the loader of another run. It is untrusted when the program running cspell made the default
 * loader untrusted.
 */
export function createRunConfigLoader(context?: ConfigLoaderContext): RunConfigLoader {
    const loader = createConfigLoader(undefined, context);
    if (!getDefaultConfigLoader().isTrusted) {
        loader.setIsTrusted(false);
    }
    return Object.assign(loader, { [Symbol.dispose]: () => loader.dispose() });
}
