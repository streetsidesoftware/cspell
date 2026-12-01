import type { Command } from 'commander';
import { Option as CommanderOption } from 'commander';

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

const shownDefaults = new WeakSet<CommanderOption>();

/**
 * Show a default in the help for an option whose default the code applies.
 * {@link dropShownDefaults} removes the value commander fills in, so a config file can still set it.
 * @param option - the option
 * @param value - the default the code applies
 * @param description - optional text to show instead of the value
 * @returns the option
 */
export function showDefault<T>(option: CommanderOption, value: T, description?: string): CommanderOption {
    shownDefaults.add(option);
    return option.default(value, description);
}

/**
 * Remove the values commander filled in from options set with {@link showDefault}.
 * @param command - the command that parsed the options
 * @param options - the parsed options
 * @returns a copy of the options without those values
 */
export function dropShownDefaults<T extends object>(command: Command, options: T): T {
    const result = { ...options };
    for (const option of command.options) {
        const key = option.attributeName();
        if (shownDefaults.has(option) && command.getOptionValueSource(key) === 'default') {
            delete (result as Record<string, unknown>)[key];
        }
    }
    return result;
}
