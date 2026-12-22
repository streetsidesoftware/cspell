import type { CSpellSettings, PnPSettings } from '@cspell/cspell-types';

import type { OptionalOrUndefined } from '../../../util/types.js';
import { clean } from '../../../util/util.js';

export type PnPSettingsOptional = OptionalOrUndefined<PnPSettings>;

export const defaultPnPSettings: PnPSettings = Object.freeze({});

let lastPnP: PnPSettings = defaultPnPSettings;

/**
 * create PnPSettings object that can be used to compare to the last call.
 * This is to reduce object churn and unnecessary configuration loading.
 * @param settings - value to normalize
 * @returns
 */
export function normalizePnPSettings(settings: PnPSettingsOptional | CSpellSettings): PnPSettings {
    if (isEqualPnPSettings(lastPnP, settings)) return lastPnP;
    if (isEqualPnPSettings(defaultPnPSettings, settings)) return defaultPnPSettings;
    const { usePnP, pnpFiles } = settings;
    return (lastPnP = clean({ usePnP, pnpFiles }));
}

export function isEqualPnPSettings(a: PnPSettingsOptional | undefined, b: PnPSettingsOptional | undefined): boolean {
    return (
        a === b ||
        (a?.usePnP === b?.usePnP && (a?.pnpFiles === b?.pnpFiles || a?.pnpFiles?.join('|') === b?.pnpFiles?.join('|')))
    );
}
