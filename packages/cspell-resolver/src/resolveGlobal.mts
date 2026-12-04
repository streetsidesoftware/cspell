import { findGlobalPaths } from './globalPaths.js';
import { requireResolve } from './requireResolve.js';

let globalPaths: string[] | undefined;

export function resolveGlobal(modulesName: string): string | undefined {
    globalPaths ??= findGlobalPaths();
    return requireResolve(modulesName, globalPaths);
}
