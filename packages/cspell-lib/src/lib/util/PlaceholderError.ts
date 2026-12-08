import { relativeToCwd } from './url.js';

/**
 * A path in the configuration that can't be used because of its placeholders.
 */
export class PlaceholderError extends Error {
    override name = 'PlaceholderError';

    /**
     * @param filename - the path as written. It never holds the value of an environment variable.
     * @param reason - what is wrong with it.
     */
    constructor(
        readonly filename: string,
        reason: string,
    ) {
        super(reason);
    }
}

/**
 * The error that rejects a config file, or settings, because of a path in it.
 * @param error - the problem with the path.
 * @param config - the config file, or where the settings came from.
 */
export function toConfigError(error: PlaceholderError, config: URL): Error {
    const source = relativeToCwd(config);
    return new Error(`Failed to resolve file: "${error.filename}" referenced from "${source}": ${error.message}`);
}
