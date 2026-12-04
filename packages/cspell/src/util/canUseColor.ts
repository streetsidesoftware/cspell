import { getEnv } from '../environment.js';

export function canUseColor(colorOption: boolean | undefined): boolean | undefined {
    if (colorOption !== undefined) return colorOption;
    const noColor = getEnv('NO_COLOR');
    if (!noColor || noColor === 'false') return undefined;
    return false;
}
