import { indexedDbTable, memoryTable, type KeyValueTable } from '@/store/persist/key-value-table';

export type SessionStore = KeyValueTable;

function createIndexedDbSessionStore(factory: IDBFactory): SessionStore {
  return indexedDbTable(factory, 'session');
}

export function createMemorySessionStore(): SessionStore & {
  readonly entries: () => ReadonlyMap<string, unknown>;
} {
  const saved = new Map<string, unknown>();
  return { ...memoryTable(saved), entries: () => saved };
}

let sharedStore: SessionStore | null = null;

export function defaultSessionStore(): SessionStore {
  if (sharedStore !== null) return sharedStore;
  try {
    if (typeof globalThis.indexedDB !== 'undefined') {
      sharedStore = createIndexedDbSessionStore(globalThis.indexedDB);
      return sharedStore;
    }
  } catch {
  }
  sharedStore = createMemorySessionStore();
  return sharedStore;
}

export async function loadOrNull(store: SessionStore, key: string): Promise<unknown> {
  try {
    return (await store.get(key)) ?? null;
  } catch {
    return null;
  }
}
