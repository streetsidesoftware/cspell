import { applicationAssert } from './errors.js';

/**
 * Load items from an iterable before they are needed.
 *
 * @param iterable - the source of the items
 * @param size - the number of active items: the one in use plus the ones waiting
 */
export function* readAhead<T>(iterable: Iterable<T>, size: number): Iterable<T> {
    applicationAssert(size >= 0, 'The size must not be negative');

    const buffer: T[] = [];

    for (const value of iterable) {
        buffer.push(value);
        if (buffer.length >= size) {
            const value = buffer[0];
            buffer.shift();
            yield value;
        }
    }

    yield* buffer;
}
