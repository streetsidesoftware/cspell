import type { Command, Help } from 'commander';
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

const groupIndent = '  ';

/**
 * How far {@link formatOptionGroups} indents the groups and their options, beyond commander's own indent.
 */
export const groupIndentWidth: number = groupIndent.length;

/**
 * Create the help formatter for {@link formatOptionGroups}.
 * It wraps text to the output width less the extra indent, so the indented lines still fit.
 * @param command - the command whose options are listed.
 * @param helpWidth - the width of the output.
 * @returns the help formatter.
 */
export function createNestedHelp(command: Command, helpWidth: number): Help {
    const helper = command.createHelp();
    helper.helpWidth = helpWidth - groupIndentWidth;
    return helper;
}

/**
 * Format options under a section heading, split by their help group headings.
 * The group headings and the options are indented one level below the section heading.
 * @param helper - the help formatter, from {@link createNestedHelp}.
 * @param command - the command the options belong to. Its option order sets the order of the groups.
 * @param heading - the section heading.
 * @param options - the options to list.
 * @param termWidth - the width of the option column.
 * @returns the lines of the section.
 */
export function formatOptionGroups(
    helper: Help,
    command: Command,
    heading: string,
    options: CommanderOption[],
    termWidth: number,
): string[] {
    const groups = helper.groupItems([...command.options], options, (option) => option.helpGroupHeading ?? 'Options:');
    const lines = [helper.styleTitle(heading)];
    for (const [groupHeading, groupOptions] of groups) {
        if (!groupOptions.length) continue;
        lines.push(groupIndent + helper.styleTitle(groupHeading));
        for (const option of groupOptions) {
            const item = helper.formatItem(
                helper.styleOptionTerm(helper.optionTerm(option)),
                termWidth,
                helper.styleOptionDescription(helper.optionDescription(option)),
                helper,
            );
            lines.push(item.replaceAll(/^/gm, groupIndent));
        }
    }
    return lines;
}
