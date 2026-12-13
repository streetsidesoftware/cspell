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
}

/**
 * Whether two contexts give the same config loader results.
 */
export function isSameConfigLoaderContext(a: ConfigLoaderContext, b: ConfigLoaderContext): boolean {
    return a.root?.href === b.root?.href && isLegacyGlobBehaviorEnabled(a) === isLegacyGlobBehaviorEnabled(b);
}

export function isLegacyGlobBehaviorEnabled(context: ConfigLoaderContext): boolean {
    return context.legacyGlobBehavior ?? true;
}
