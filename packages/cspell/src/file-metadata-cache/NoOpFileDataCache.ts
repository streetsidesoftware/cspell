import type { FileDataCache } from './FileDataCache.js';

export class NoOpFileDataCache<T> implements FileDataCache<T> {
    get(): Promise<T | undefined> {
        return Promise.resolve(undefined);
    }
    set(): Promise<void> {
        return Promise.resolve();
    }
    reconcile(): Promise<void> {
        return Promise.resolve();
    }
    reset(): Promise<void> {
        return Promise.resolve();
    }
}
