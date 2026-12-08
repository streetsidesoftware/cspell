import type { LoadOptions } from './DictionaryLoader.js';

export class SpellingDictionaryLoadError extends Error {
    readonly name: string;
    /**
     * @param raw - the dictionary's path as written in the config file, when it's shown in place of the file.
     */
    constructor(
        readonly uri: string,
        readonly options: LoadOptions,
        readonly cause: Error,
        message: string,
        readonly raw?: string | undefined,
    ) {
        super(message);
        this.name = options.name;
    }
}

export function isSpellingDictionaryLoadError(e: Error): e is SpellingDictionaryLoadError {
    return e instanceof SpellingDictionaryLoadError;
}
