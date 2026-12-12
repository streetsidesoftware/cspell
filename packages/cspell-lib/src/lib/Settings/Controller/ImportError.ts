import { isError } from '../../util/errors.js';
import { toMessageFileName } from '../../util/url.js';

export class ImportError extends Error {
    readonly cause: Error | undefined;
    constructor(msg: string, cause?: Error | unknown) {
        if (isError(cause)) {
            msg += `\n  ${cause.message}`;
        }
        super(msg);
        this.cause = isError(cause) ? cause : undefined;
    }
}

export class ConfigFileReadError extends ImportError {
    constructor(filename: string, cause?: Error | unknown) {
        super(`Failed to read config file: "${toMessageFileName(filename)}"`, cause);
    }
}

export class UnsupportedSchema extends Error {
    constructor(msg: string) {
        super(msg);
    }
}

export class UnsupportedPnpFile extends Error {
    constructor(msg: string) {
        super(msg);
    }
}
