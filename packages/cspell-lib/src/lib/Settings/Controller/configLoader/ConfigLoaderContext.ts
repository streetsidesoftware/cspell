/**
 * What the run supplies to a config loader, such as the root specified on the command line.
 */
export interface ConfigLoaderContext {
    /**
     * The root folder specified for the run, such as with `--root`.
     * Leave it `undefined` when no root is specified.
     */
    readonly root?: URL | undefined;

    /**
     * When enabled and a root is specified, globs in a config file with no `version` and no `globRoot` are relative to
     * the root instead of the config file.
     *
     * The default changes to disabled in v11.
     *
     * @default true
     */
    readonly legacyGlobBehavior?: boolean | undefined;

    /**
     * Replaces `${env:NAME}` in a config file with the value of the environment variable.
     *
     * When disabled, a config file that needs a variable replaced is rejected.
     *
     * A loader that isn't trusted never replaces `${env:NAME}`, even when this is enabled.
     *
     * @default true
     */
    readonly envSubstitution?: boolean | undefined;

    /**
     * Loads the nearest Yarn Plug'n'Play file when a config file sets `usePnP`.
     *
     * When disabled, `usePnP` and `pnpFiles` have no effect.
     *
     * A loader that isn't trusted never loads a Plug'n'Play file, even when this is enabled.
     *
     * @default true
     */
    readonly loadPnPFiles?: boolean | undefined;
}

/**
 * Whether two contexts give the same config loader results.
 */
export function isEqualConfigLoaderContext(a: ConfigLoaderContext, b: ConfigLoaderContext): boolean {
    return (
        a.root?.href === b.root?.href &&
        isLegacyGlobBehaviorEnabled(a) === isLegacyGlobBehaviorEnabled(b) &&
        isEnvSubstitutionEnabled(a) === isEnvSubstitutionEnabled(b) &&
        isLoadPnPFilesEnabled(a) === isLoadPnPFilesEnabled(b)
    );
}

export function isLegacyGlobBehaviorEnabled(context: ConfigLoaderContext): boolean {
    return context.legacyGlobBehavior ?? true;
}

export function isEnvSubstitutionEnabled(context: ConfigLoaderContext): boolean {
    return context.envSubstitution ?? true;
}

export function isLoadPnPFilesEnabled(context: ConfigLoaderContext): boolean {
    return context.loadPnPFiles ?? true;
}
