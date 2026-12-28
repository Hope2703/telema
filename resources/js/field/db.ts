/** Mémoire du téléphone (IndexedDB). Trois tiroirs : envois en attente, machines connues, divers. */
const NAME = 'telema';
type Store = 'outbox' | 'machines' | 'kv';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
    opening ??= new Promise((resolve, reject) => {
        const r = indexedDB.open(NAME, 1);
        r.onupgradeneeded = () => {
            r.result.createObjectStore('outbox', { keyPath: 'uuid' });
            r.result.createObjectStore('machines', { keyPath: 'token' });
            r.result.createObjectStore('kv');
        };
        r.onsuccess = () => {
            r.result.onclose = () => { opening = null; };
            resolve(r.result);
        };
        r.onerror = () => { opening = null; reject(r.error); };
    });
    return opening;
}

async function run<T>(store: Store, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = work(tx.objectStore(store));
        // « complete » et non « success » : l'écriture est alors vraiment sur le disque.
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = tx.onerror = () => reject(tx.error ?? req.error);
    });
}

export const db = {
    get: <T>(s: Store, key: string) => run<T | undefined>(s, 'readonly', (o) => o.get(key)),
    all: <T>(s: Store) => run<T[]>(s, 'readonly', (o) => o.getAll()),
    put: (s: Store, value: unknown, key?: string) => run(s, 'readwrite', (o) => (key === undefined ? o.put(value) : o.put(value, key))),
    remove: (s: Store, key: string) => run(s, 'readwrite', (o) => o.delete(key)),
};
