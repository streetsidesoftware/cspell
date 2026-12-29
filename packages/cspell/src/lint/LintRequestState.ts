import type { RequestConfigLoader } from '../request/index.js';

/**
 * The state that the parts of the linter share for one whole run.
 */
export interface LintRequestState {
    readonly configLoader: RequestConfigLoader;
}
