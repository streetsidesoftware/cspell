/**
 * Stores data for each file. Stored data is only returned while the file and the files it depends on are unchanged.
 */
export interface FileDataCache<T> {
    /**
     * The data stored for a file, or `undefined` when there is none or it is no longer valid.
     *
     * Call this before reading the file, and `set` after. If the file is edited in between, the next run does not reuse
     * its data.
     *
     * Don't change the data: files with equal data can share it, and it can be frozen.
     */
    get(filename: string): Promise<T | undefined>;
    /**
     * Stores the data for a file.
     *
     * Don't change the data afterwards: files with equal data can share it, and it can be frozen.
     * @param dependsUponFiles - The data is only valid while these files are unchanged.
     */
    set(filename: string, data: T, dependsUponFiles: string[]): Promise<void>;
    /**
     * Persists the in-memory cache to disk.
     */
    reconcile(): Promise<void>;
    reset(): Promise<void>;
}
