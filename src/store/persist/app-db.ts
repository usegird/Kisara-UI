const DB_NAME = 'kisaraui';

export const WRITE_DELAY_MS = 800;
const DB_VERSION = 12;

export type AppStoreName =
  | 'object-info'
  | 'session'
  | 'chat'
  | 'chat-meta'
  | 'preset'
  | 'system-prompt'
  | 'dictionary'
  | 'avatar';

const STORES: Readonly<Record<AppStoreName, string | null>> = {
  'object-info': 'baseUrl',
  session: null,
  chat: null,
  'chat-meta': null,
  preset: null,
  'system-prompt': null,
  dictionary: null,
  avatar: null,
};

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function openAppDb(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of [...db.objectStoreNames]) {
        if (!(name in STORES)) db.deleteObjectStore(name);
      }
      for (const [name, keyPath] of Object.entries(STORES)) {
        if (db.objectStoreNames.contains(name)) continue;
        if (keyPath === null) db.createObjectStore(name);
        else db.createObjectStore(name, { keyPath });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened'));
    request.onblocked = () => reject(new Error('IndexedDB is blocked by another page'));
  });
}

export async function withAppStore<T>(
  factory: IDBFactory,
  name: AppStoreName,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openAppDb(factory);
  try {
    return await promisify(run(db.transaction(name, mode).objectStore(name)));
  } finally {
    db.close();
  }
}

function openExistingDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const request = globalThis.indexedDB.open(DB_NAME);
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = () => resolve(null);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function readFromExistingDb(name: AppStoreName, key: string): Promise<unknown> {
  let db: IDBDatabase | null = null;
  try {
    db = await openExistingDb();
    if (db === null) return null;
    const store = db.transaction(name, 'readonly').objectStore(name);
    return (await promisify<unknown>(store.get(key))) ?? null;
  } catch {
    return null;
  } finally {
    db?.close();
  }
}
