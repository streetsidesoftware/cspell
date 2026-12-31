import type { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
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
    readonly #normalizedEntries: Map<string, SeenEntry> = new Map();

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
        const seen = this.#normalizedEntries.get(key);
        if (seen) return seen;

        let state: FileState;
        try {
            state = await this.#readFileState(file);
        } catch (error) {
            this.cache.removeKey(key);
            return { key: file, notFound: true, err: toError(error) };
        }

        const cached = this.cache.get(key);
        const unchanged = cached && isSameState(cached, state);
        // The cached meta data of a changed file can hold a result for its old content, so start with new meta data.
        const entry = { key, changed: !unchanged, meta: unchanged ? cached : state };
        this.#normalizedEntries.set(key, entry);
        return entry;
    }

    async #readFileState(file: string): Promise<FileState> {
        const { size, mtime } = await fs.stat(file);
        if (!this.useChecksum) return { size, mtime: mtime.getTime() };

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
        this.#normalizedEntries.clear();
        await this.cache.destroy();
    }

    async reconcile(): Promise<void> {
        for (const [entryKey, cacheEntry] of this.#normalizedEntries.entries()) {
            this.cache.set(entryKey, cacheEntry.meta);
        }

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

function toError(error: unknown): Error {
    if (error instanceof Error) {
        return error;
    }
    if (typeof error === 'string') {
        return new Error(error);
    }
    return new Error('Unknown error', { cause: error });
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
    err?: Error | undefined;
    changed?: boolean | undefined;
    meta?: Meta | undefined;
}

/** The entry of a file that was found. */
interface SeenEntry extends CacheEntry {
    meta: Meta;
}

export type FileDescriptor = Readonly<CacheEntry>;

export interface FileEntryCache {
    /**
     * Get a file's descriptor, which describes the file as it was when first asked for.
     *
     * Get the descriptor before reading the file. A file edited after that is seen as changed by the next run.
     */
    getFileDescriptor(file: string): Promise<FileDescriptor>;

    /**
     * Deletes the cache file from the disk and clears the memory cache
     */
    destroy(): Promise<void>;

    /**
     * Save the cache file.
     *
     * - A file asked for in this run is saved as it was when first asked for.
     * - Any other file keeps its entry.
     * - A file that no longer exists is removed.
     */
    reconcile(): Promise<void>;
}

export function normalizePath(filePath: string): string {
    if (path.sep === '/') return filePath;
    return filePath.split(path.sep).join('/');
}
