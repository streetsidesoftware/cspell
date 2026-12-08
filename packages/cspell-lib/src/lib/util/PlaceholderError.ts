import { relativeToCwd } from './url.js';

/**
 * A path in the configuration that can't be used because of its placeholders.
 */
export class PlaceholderError extends Error {
    override name = 'PlaceholderError';

    /**
     * @param filename - the raw path. It never holds the value of an environment variable.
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
 * The error that rejects a config file because of the paths in it. It holds one error for each path.
 * @param errors - the problem with each path.
 * @param config - the config file.
 */
export function toConfigError(errors: PlaceholderError[], config: URL): AggregateError {
    const source = relativeToCwd(config);
    const pathErrors = errors.map(
        (error) =>
            new Error(`Failed to resolve file: "${error.filename}" referenced from "${source}": ${error.message}`),
    );
    return new AggregateError(pathErrors, `Failed to resolve paths in config file: "${source}"`);
}
