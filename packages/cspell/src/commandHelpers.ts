import * as fs from 'node:fs';

import type { Command } from 'commander';
import { Option as CommanderOption } from 'commander';

/**
 * Report every `--config` file that cannot be read, the same way `cspell lint` does.
 * Commands that loaded their configuration lazily used to carry on as if no config
 * had been given, so a typo in `--config` silently checked everything with the
 * default configuration.
 * @param configFiles the `--config` values given on the command line.
 * @returns false when at least one file could not be read.
 */
export function reportUnreadableConfigFiles(configFiles: unknown): boolean {
    let readable = true;
    const files = Array.isArray(configFiles) ? configFiles : [configFiles];
    for (const file of files) {
        if (typeof file !== 'string') continue;
        try {
            fs.readFileSync(file);
        } catch {
            console.error(`Configuration Error: Failed to read config file: "${file}"`);
            readable = false;
        }
    }
    return readable;
}

/**
 * Collects string values into an array.
 * @param value the new value(s) to collect.
 * @param previous the previous values.
 * @returns the new values appended to the previous values.
 */
export function collect(value: string | string[], previous: string[] | undefined): string[] {
    const values = Array.isArray(value) ? value : [value];
    return previous ? [...previous, ...values] : values;
}

/**
 * Collects string values into an array, prefixing each value with the given prefix.
 * @param prefix the prefix to add to each value.
 * @returns a function that collects values with the given prefix.
 */
export function prefixCollect(prefix: string): (value: string | string[], previous: string[] | undefined) => string[] {
    return (value: string | string[], previous: string[] | undefined): string[] => {
        const values = (Array.isArray(value) ? value : [value]).map((v) => prefix + v);
        return previous ? [...previous, ...values] : values;
    };
}

/**
 * Create Option - a helper function to create a commander option.
 * @param name - the name of the option
 * @param description - the description of the option
 * @param parseArg - optional function to parse the argument
 * @param defaultValue - optional default value
 * @returns CommanderOption
 */
export function crOpt<T>(
    name: string,
    description: string,
    parseArg?: (value: string, previous: T) => T,
    defaultValue?: T,
): CommanderOption {
    const option = new CommanderOption(name, description);
    if (parseArg) {
        option.argParser(parseArg);
    }
    if (defaultValue !== undefined) {
        option.default(defaultValue);
    }
    return option;
}

/**
 * Remove the values commander filled in from an option's default, so the code's own defaults apply,
 * such as a value from a config file.
 * @param command - the command that parsed the options
 * @param options - the parsed options
 * @param keys - the options whose default the code applies
 * @returns a copy of the options without those values
 */
export function dropDefaults<T extends object>(command: Command, options: T, keys: readonly (keyof T & string)[]): T {
    const result = { ...options };
    for (const key of keys) {
        if (command.getOptionValueSource(key) === 'default') {
            delete result[key];
        }
    }
    return result;
}
