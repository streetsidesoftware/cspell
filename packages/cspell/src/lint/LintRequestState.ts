import type { RequestConfigLoader } from '../util/RequestConfigLoader.js';

/**
 * The state of one lint run.
 *
 * Something belongs here only when it lasts for the whole run and more than one part of the linter needs it. Functions
 * that process files get only the values they need, not this state.
 */
export interface LintRequestState {
    readonly configLoader: RequestConfigLoader;
}
