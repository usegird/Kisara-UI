import { withAppStore, type AppStoreName } from '@/store/persist/app-db';

export interface KeyValueTable {
  readonly get: (key: string) => Promise<unknown>;
  readonly put: (key: string, value: unknown) => Promise<void>;
  readonly delete: (key: string) => Promise<void>;
  readonly keys: () => Promise<string[]>;
}

export function indexedDbTable(factory: IDBFactory, name: AppStoreName): KeyValueTable {
  return {
    get: (key) => withAppStore(factory, name, 'readonly', (store) => store.get(key)),
    put: async (key, value) => {
      await withAppStore(factory, name, 'readwrite', (store) => store.put(value, key));
    },
    delete: async (key) => {
      await withAppStore(factory, name, 'readwrite', (store) => store.delete(key));
    },
    keys: async () => {
      const keys = await withAppStore(factory, name, 'readonly', (store) => store.getAllKeys());
      return keys.filter((key): key is string => typeof key === 'string');
    },
  };
}

export function memoryTable(saved = new Map<string, unknown>()): KeyValueTable {
  return {
    get: (key) => Promise.resolve(saved.has(key) ? structuredClone(saved.get(key)) : undefined),
    put: (key, value) => {
      saved.set(key, structuredClone(value));
      return Promise.resolve();
    },
    delete: (key) => {
      saved.delete(key);
      return Promise.resolve();
    },
    keys: () => Promise.resolve([...saved.keys()]),
  };
}
