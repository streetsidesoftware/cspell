import assert from 'node:assert';

/**
 * Pull items from an iterable before they are needed, so work they start, such as reading a file, can begin early.
 * @param iterable - the source of the items
 * @param size - the number of active items: the one in use plus the ones waiting
 */
export function* readAhead<T>(iterable: Iterable<T>, size: number): Iterable<T> {
    assert(size >= 0);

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
