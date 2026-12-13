export async function run(): Promise<void> {
    await (await import('./extract-properties.mts')).run();
    await (await import('./update-contributors.mts')).run();
    await (await import('./gen-help.mts')).run();
    await (await import('./gen-config-file-list.mts')).run();
}

if (import.meta.main) {
    run();
}
