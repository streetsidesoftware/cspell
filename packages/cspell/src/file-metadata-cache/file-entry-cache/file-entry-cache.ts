import type { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import type { Stats } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { FlatCache } from './flatCache.js';
import { loadCacheFile as loadFlatCache } from './flatCache.js';

export async function createFromFile(
    cacheFileUrl: URL,
    useChecksum?: boolean,
    currentWorkingDir?: URL,
): Promise<FileEntryCache> {
    const cache = await loadFlatCache<Meta>(cacheFileUrl);
    const fec = new ImplFileEntryCache(cache, useChecksum ?? false, currentWorkingDir);
    await fec.removeNotFoundFiles();
    return fec;
}

class ImplFileEntryCache implements FileEntryCache {
    readonly cache: FlatCache<Meta>;
    readonly useChecksum: boolean;
    /** The state of each file when it was first asked for. */
    readonly #fileStates: Map<string, FileState> = new Map();

    /**
     * To enable relative paths as the key with current working directory
     */
    readonly currentWorkingDir: string | undefined;

    constructor(cache: FlatCache<Meta>, useChecksum?: boolean, currentWorkingDir?: URL) {
        this.cache = cache;
        this.useChecksum = useChecksum || false;
        this.currentWorkingDir = currentWorkingDir ? fileURLToPath(currentWorkingDir) : undefined;
    }

    async removeNotFoundFiles() {
        // Remove not found entries
        for (const fPath of this.cache.keys()) {
            try {
                const filePath = this.resolveKeyToFile(fPath);
                await fs.stat(filePath);
            } catch (error) {
                if (isNodeError(error) && error.code === 'ENOENT') {
                    this.cache.removeKey(fPath);
                }
            }
        }
    }

    /**
     * Given a buffer, calculate md5 hash of its content.
     * @param  buffer buffer to calculate hash on
     * @return content hash digest
     */
    #getHash(buffer: Buffer | string): string {
        return crypto.createHash('md5').update(buffer).digest('hex');
    }

    async getFileDescriptor(file: string): Promise<FileDescriptor> {
        const key = this.#getFileKey(file);
        const state = await this.#getFileState(key, file);
        if (!state) {
            this.cache.removeKey(key);
            return { key: file, notFound: true };
        }
        const meta = this.cache.get(key);
        return { key, changed: !meta || !isSameState(meta, state), meta };
    }

    async setData(file: string, data: unknown): Promise<void> {
        const key = this.#getFileKey(file);
        const state = await this.#getFileState(key, file);
        if (!state) return;
        this.cache.set(key, { ...state, data });
    }

    /**
     * Get the state of a file when it was first asked for, or `undefined` when the file is not found.
     */
    async #getFileState(key: string, file: string): Promise<FileState | undefined> {
        const known = this.#fileStates.get(key);
        if (known) return known;
        const state = await this.#readFileState(file);
        if (state) this.#fileStates.set(key, state);
        return state;
    }

    async #readFileState(file: string): Promise<FileState | undefined> {
        let stats: Stats;
        try {
            stats = await fs.stat(file);
        } catch {
            return undefined;
        }
        if (!this.useChecksum) return { size: stats.size, mtime: stats.mtime.getTime() };

        let content: Buffer | string;
        try {
            content = await fs.readFile(file);
        } catch {
            content = '';
        }
        return { hash: this.#getHash(content) };
    }

    /**
     * Deletes the cache file from the disk and clears the memory cache
     */
    async destroy(): Promise<void> {
        this.#fileStates.clear();
        await this.cache.destroy();
    }

    async reconcile(): Promise<void> {
        await this.removeNotFoundFiles();
        await this.cache.save();
    }

    resolveKeyToFile(entryKey: string): string {
        if (this.currentWorkingDir) {
            return path.resolve(this.currentWorkingDir, entryKey);
        }
        return entryKey;
    }

    #getFileKey(file: string): string {
        if (this.currentWorkingDir && path.isAbsolute(file)) {
            return normalizePath(path.relative(this.currentWorkingDir, file));
        }
        return normalizePath(file);
    }
}

function isSameState(a: FileState, b: FileState): boolean {
    return a.size === b.size && a.mtime === b.mtime && a.hash === b.hash;
}

interface NodeError extends Error {
    code?: string;
}

function isNodeError(error: unknown): error is NodeError {
    return typeof error === 'object' && error !== null && 'code' in error;
}

interface UserData {
    data?: unknown;
}

/**
 * What is compared to detect a change: the size and time, or the hash.
 */
interface FileState {
    size?: number | undefined;
    mtime?: number | undefined;
    hash?: string | undefined;
}

interface Meta extends FileState, UserData {}

interface CacheEntry {
    key: string;
    notFound?: boolean;
    changed?: boolean | undefined;
    meta?: Meta | undefined;
}

export type FileDescriptor = Readonly<CacheEntry>;

export interface FileEntryCache {
    /**
     * Get a file's stored entry, and whether the file has changed since its data was stored.
     *
     * Call this before reading the file. A file edited after that is seen as changed by the next run.
     */
    getFileDescriptor(file: string): Promise<FileDescriptor>;

    /**
     * Store the data for a file, with the file's state when first asked for.
     *
     * Only this updates a file's entry. Looking up a file leaves its entry as it is, or removes it when the file is not
     * found.
     *
     * Data for a file that is not found is ignored.
     */
    setData(file: string, data: unknown): Promise<void>;

    /**
     * Deletes the cache file from the disk and clears the memory cache
     */
    destroy(): Promise<void>;

    /**
     * Save the cache file, without the entries of files that no longer exist.
     */
    reconcile(): Promise<void>;
}

export function normalizePath(filePath: string): string {
    if (path.sep === '/') return filePath;
    return filePath.split(path.sep).join('/');
}
