export interface CSpellEnvironmentVariables {
    /**
     * Enable logging ALL dictionary requests.
     * Acceptable values are: 'true', 'false', 't', 'f', 'on', 'off', 'yes', 'no', '1', '0'
     */
    CSPELL_ENABLE_DICTIONARY_LOGGING?: string;
    /**
     * The path to the dictionary log file.
     */
    CSPELL_ENABLE_DICTIONARY_LOG_FILE?: string;
    /**
     * A Csv list of fields to log.
     * Fields:
     * - time: the time the check was made in milliseconds
     * - word: the word being checked
     * - value: the result of the check
     */
    CSPELL_ENABLE_DICTIONARY_LOG_FIELDS?: string;
    /**
     * The root folder that cspell-lib uses for `${root}` in globs, and as the glob root of some configuration files
     * without a `version`.
     * When it is not set, `cspell lint` sets it to the folder given with `--root` or `CSPELL_ROOT` during the run.
     */
    CSPELL_GLOB_ROOT?: string;
    /**
     * The root folder for `cspell lint`, used when `--root` is not given.
     */
    CSPELL_ROOT?: string;
    /**
     * Path to a specific CSpell config file.
     */
    CSPELL_CONFIG_PATH?: string;
    /**
     * Path to the default CSpell config file, used if no other config is found.
     */
    CSPELL_DEFAULT_CONFIG_PATH?: string;
    /**
     * Allow checking `--file` and `--file-list` documents referenced by symbolic links.
     * The `--follow-symlinks` and `--no-follow-symlinks` options take precedence.
     * Acceptable values are: 'true', 'false', 't', 'f', 'on', 'off', 'yes', 'no', '1', '0'
     */
    CSPELL_FOLLOW_SYMLINKS?: string;
    /**
     * Follow symbolic links when matching globs.
     * The `--glob-symlinks` and `--no-glob-symlinks` options take precedence.
     * Acceptable values are: 'true', 'false', 't', 'f', 'on', 'off', 'yes', 'no', '1', '0'
     */
    CSPELL_GLOB_SYMLINKS?: string;
}

export type EnvironmentKeys = keyof CSpellEnvironmentVariables;

type EnvironmentKeyNames = {
    [K in EnvironmentKeys]: K;
};

export const environmentKeys: EnvironmentKeyNames = {
    CSPELL_ENABLE_DICTIONARY_LOGGING: 'CSPELL_ENABLE_DICTIONARY_LOGGING',
    CSPELL_ENABLE_DICTIONARY_LOG_FILE: 'CSPELL_ENABLE_DICTIONARY_LOG_FILE',
    CSPELL_ENABLE_DICTIONARY_LOG_FIELDS: 'CSPELL_ENABLE_DICTIONARY_LOG_FIELDS',
    CSPELL_GLOB_ROOT: 'CSPELL_GLOB_ROOT',
    CSPELL_ROOT: 'CSPELL_ROOT',
    CSPELL_CONFIG_PATH: 'CSPELL_CONFIG_PATH',
    CSPELL_DEFAULT_CONFIG_PATH: 'CSPELL_DEFAULT_CONFIG_PATH',
    CSPELL_FOLLOW_SYMLINKS: 'CSPELL_FOLLOW_SYMLINKS',
    CSPELL_GLOB_SYMLINKS: 'CSPELL_GLOB_SYMLINKS',
};

export function getEnvironmentVariables(): CSpellEnvironmentVariables {
    return process.env as CSpellEnvironmentVariables;
}

export function setEnvironmentVariable<K extends EnvironmentKeys>(key: K, value: CSpellEnvironmentVariables[K]): void {
    process.env[key] = value;
}

export function deleteEnvironmentVariable(key: EnvironmentKeys): void {
    delete process.env[key];
}

export function getEnvironmentVariable<K extends EnvironmentKeys>(key: K): CSpellEnvironmentVariables[K] | undefined {
    return process.env[key];
}

export function truthy(value: string | undefined): boolean {
    switch (value?.toLowerCase().trim()) {
        case 't':
        case 'true':
        case 'on':
        case 'yes':
        case '1': {
            return true;
        }
    }
    return false;
}
