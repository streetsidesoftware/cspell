interface Tree<V extends object> {
    v?: V;
    c?: Map<string, Map<unknown, Tree<V>>>;
}

const compare = Intl.Collator().compare;

export class ShallowObjectCollection<T extends object> {
    private tree: Tree<T> = {};

    get(v: T): T {
        if (typeof v !== 'object' || v === null) {
            return v;
        }
        const keys = Object.entries(v)
            .filter((entry) => entry[1] !== undefined)
            .sort((a, b) => compare(a[0], b[0]));
        let t = this.tree;
        for (const [key, obj] of keys) {
            if (!t.c) {
                t.c = new Map();
            }
            const c0 = t.c.get(key);
            const cc = c0 || new Map<unknown, Tree<T>>();
            if (!c0) {
                t.c.set(key, cc);
            }
            const c1 = cc.get(obj);
            const ccc = c1 || {};
            if (!c1) {
                cc.set(obj, ccc);
            }
            t = ccc;
        }

        if (t.v) return t.v;
        t.v = v;
        return v;
    }
}

/** The number of objects to add before the older ones move to their second chance. */
const DEFAULT_MAX_SIZE = 10_000;

/**
 * A collection of unique objects.
 *
 * Equal objects become one object, at every level of nesting.
 *
 * To limit memory, it only remembers objects that were used recently. When an equal object comes back much later, the
 * two can stay separate.
 */
export class Collection {
    readonly #maxSize: number;
    /** Identifies each unique object in the keys of the objects that contain it. */
    readonly #ids = new WeakMap<object, number>();
    #nextId = 0;
    #recent = new Map<string, object>();
    #secondChance = new Map<string, object>();

    constructor(maxSize: number = DEFAULT_MAX_SIZE) {
        this.#maxSize = maxSize;
    }

    /**
     * Add a value to the collection.
     *
     * The value is now owned by the collection:
     * - It is frozen, along with its nested objects.
     * - Its nested objects can be replaced by equal ones.
     *
     * @param value - plain data, as in JSON, without circular references.
     * @returns the equal object that is already in the collection, or `value`.
     */
    add<T>(value: T): T {
        return isObject(value) ? this.#addObject(value) : value;
    }

    #addObject<T extends object>(obj: T): T {
        if (this.#ids.has(obj)) return obj;

        const key = this.#shareNestedObjects(obj);
        const found = this.#find(key);
        // Objects with the same key have the same content.
        if (found) return found as T;

        this.#ids.set(obj, this.#nextId++);
        this.#remember(key, obj);
        return Object.freeze(obj);
    }

    /**
     * Replace the nested objects by the unique ones.
     * @returns the key that identifies the content of the object.
     */
    #shareNestedObjects(obj: object): string {
        const isArray = Array.isArray(obj);
        const isFrozen = Object.isFrozen(obj);
        const fields = obj as Record<string, unknown>;
        let key = isArray ? '[' : '{';
        for (const [name, value] of Object.entries(obj)) {
            if (value === undefined && !isArray) continue;
            const unique = this.add(value);
            if (unique !== value && !isFrozen) {
                fields[name] = unique;
            }
            const content = isObject(unique) ? `#${this.#ids.get(unique)}` : JSON.stringify(unique);
            key += `${JSON.stringify(name)}:${content},`;
        }
        return key;
    }

    #find(key: string): object | undefined {
        const recent = this.#recent.get(key);
        if (recent) return recent;
        const found = this.#secondChance.get(key);
        if (found) {
            this.#remember(key, found);
        }
        return found;
    }

    #remember(key: string, obj: object): void {
        if (this.#recent.size >= this.#maxSize) {
            this.#secondChance = this.#recent;
            this.#recent = new Map();
        }
        this.#recent.set(key, obj);
    }
}

function isObject(value: unknown): value is object {
    return typeof value === 'object' && value !== null;
}
