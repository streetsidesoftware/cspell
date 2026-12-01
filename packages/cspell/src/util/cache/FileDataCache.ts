/**
 * Stores data for each file. Stored data is only returned while the file and the files it depends on are unchanged.
 */
export interface FileDataCache<T> {
    /**
     * The data stored for a file, or `undefined` when there is none or it is no longer valid.
     */
    get(filename: string): Promise<T | undefined>;
    /**
     * Stores the data for a file.
     * @param dependsUponFiles - The data is only valid while these files are unchanged.
     */
    set(filename: string, data: T, dependsUponFiles: string[]): Promise<void>;
    /**
     * Persists the in-memory cache to disk.
     */
    reconcile(): Promise<void>;
    reset(): Promise<void>;
}
