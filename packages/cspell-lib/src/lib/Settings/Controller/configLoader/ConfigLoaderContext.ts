/**
 * What the run supplies to a config loader, such as the root given on the command line.
 */
export interface ConfigLoaderContext {
    /**
     * The root folder given for the run, such as with `--root`.
     * Leave it `undefined` when no root is given.
     */
    readonly root?: URL | undefined;

    /**
     * When enabled and a root is given, globs in a config file with no `version` and no `globRoot` are relative to the
     * root instead of the config file.
     *
     * The default changes to disabled in v11.
     *
     * @default true
     */
    readonly legacyGlobBehavior?: boolean | undefined;

    /**
     * Replaces `${env:NAME}` in paths written in a config file with the value of the environment variable.
     *
     * When disabled, a config file with `${env:NAME}` in a path is rejected.
     *
     * A loader that isn't trusted never replaces `${env:NAME}`, even when this is enabled.
     *
     * @default true
     */
    readonly envSubstitution?: boolean | undefined;
}

/**
 * Whether two contexts give the same config loader results.
 */
export function isEqualConfigLoaderContext(a: ConfigLoaderContext, b: ConfigLoaderContext): boolean {
    return (
        a.root?.href === b.root?.href &&
        isLegacyGlobBehaviorEnabled(a) === isLegacyGlobBehaviorEnabled(b) &&
        isEnvSubstitutionEnabled(a) === isEnvSubstitutionEnabled(b)
    );
}

export function isLegacyGlobBehaviorEnabled(context: ConfigLoaderContext): boolean {
    return context.legacyGlobBehavior ?? true;
}

export function isEnvSubstitutionEnabled(context: ConfigLoaderContext): boolean {
    return context.envSubstitution ?? true;
}
