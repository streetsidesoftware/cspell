import type { CSpellSettings } from '@cspell/cspell-types';

export function isObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function isCSpellSettings(cfg: unknown): cfg is CSpellSettings {
    return isObject(cfg);
}
