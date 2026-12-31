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
        const seen = this.#normalizedEntries.get(this.#getFileKey(file));
        if (seen) return seen;

        let fstat: Stats;

        try {
            fstat = await fs.stat(file);
        } catch (error) {
            this.#removeEntry(file);
            return { key: file, notFound: true, err: toError(error) };
        }

        if (this.useChecksum) {
            return this.#getFileDescriptorUsingChecksum(file);
        }

        return this.#getFileDescriptorUsingMtimeAndSize(file, fstat);
    }

    #getFileDescriptorUsingMtimeAndSize(file: string, fstat: Stats): FileDescriptor {
        const key = this.#getFileKey(file);
        const cached = this.cache.get(key);
        const size = fstat.size;
        const mtime = fstat.mtime.getTime();
        const isSame = cached?.size === size && cached.mtime === mtime;

        return this.#addEntry(key, isSame ? cached : undefined, { size, mtime });
    }

    async #getFileDescriptorUsingChecksum(file: string): Promise<FileDescriptor> {
        const key = this.#getFileKey(file);
        const cached = this.cache.get(key);

        let contentBuffer;
        try {
            contentBuffer = await fs.readFile(file);
        } catch {
            contentBuffer = '';
        }

        const hash = this.#getHash(contentBuffer);

        return this.#addEntry(key, cached?.hash === hash ? cached : undefined, { hash });
    }

    /**
     * Add the entry for a file seen in this run.
     *
     * A changed file starts with new meta data. The cached meta data can hold a result for the old content.
     */
    #addEntry(key: string, unchangedMeta: Meta | undefined, newMeta: Meta): SeenEntry {
        const entry = { key, changed: !unchangedMeta, meta: unchangedMeta ?? newMeta };
        this.#normalizedEntries.set(key, entry);
        return entry;
    }

    /**
     * Remove an entry from the file-entry-cache. Useful to force the file to still be considered
     * modified the next time the process is run
     */
    #removeEntry(file: string): void {
        const key = this.#getFileKey(file);
        this.#normalizedEntries.delete(key);
        this.cache.removeKey(key);
    }

    /**
     * Deletes the cache file from the disk and clears the memory cache
     */
    async destroy(): Promise<void> {
        this.#normalizedEntries.clear();
        await this.cache.destroy();
    }

    /**
     * Persist the files seen in this run to the cache.
     */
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

interface Meta extends UserData {
    size?: number | undefined;
    mtime?: number | undefined;
    hash?: string | undefined;
}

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
     * Get a file's descriptor, as the file was when it was first asked for.
     *
     * Ask for it before reading the file. If the file is edited later in the run, the next run sees it as changed.
     */
    getFileDescriptor(file: string): Promise<FileDescriptor>;

    /**
     * Deletes the cache file from the disk and clears the memory cache
     */
    destroy(): Promise<void>;

    /**
     * Persist the files seen in this run to the cache.
     */
    reconcile(): Promise<void>;
}

export function normalizePath(filePath: string): string {
    if (path.sep === '/') return filePath;
    return filePath.split(path.sep).join('/');
}
