import type { ImportFileRef } from '@cspell/cspell-types';

import { toError } from '../../../util/errors.js';
import type { CSpellSettingsWST } from './types.js';

export function extractImportErrors(settings: CSpellSettingsWST): ImportFileRefWithError[] {
    const imports = mergeImportRefs(settings);
    return !imports ? [] : [...imports.values()].filter(isImportFileRefWithError).flatMap(expandErrors);
}

export function extractImports(settings: CSpellSettingsWST): ImportFileRef[] {
    const imports = mergeImportRefs(settings);
    return !imports ? [] : [...imports.values()];
}

type Imports = CSpellSettingsWST['__imports'];

function mergeImportRefs(left: CSpellSettingsWST, right: CSpellSettingsWST = {}): Imports {
    const imports = new Map(left.__imports || []);
    if (left.__importRef) {
        imports.set(left.__importRef.filename, left.__importRef);
    }
    if (right.__importRef) {
        imports.set(right.__importRef.filename, right.__importRef);
    }
    const rightImports = right.__imports?.values() || [];
    for (const ref of rightImports) {
        imports.set(ref.filename, ref);
    }
    return imports.size ? imports : undefined;
}

export interface ImportFileRefWithError extends ImportFileRef {
    error: Error;
}

function isImportFileRefWithError(ref: ImportFileRef): ref is ImportFileRefWithError {
    return !!ref.error;
}

/**
 * An `AggregateError`, such as the one that rejects a config file for its paths, is listed as its errors.
 */
function expandErrors(ref: ImportFileRefWithError): ImportFileRefWithError[] {
    if (!(ref.error instanceof AggregateError)) return [ref];
    return ref.error.errors.map((error) => ({ ...ref, error: toError(error) }));
}
