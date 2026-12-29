import type { StateCreator, StoreApi } from 'zustand';

export interface GuardedStore {
  readonly origin: Error;
  readonly api: StoreApi<unknown>;
  depth: number;
  writes: number;
}

interface Guard {
  readonly stores: GuardedStore[];
  readonly faults: string[];
}

const MAX_DEPTH = 4;
const MAX_WRITES = 1_000;

const guard: Guard = { stores: [], faults: [] };
let maxWrites = MAX_WRITES;

export function guarded<T>(create: StateCreator<T>): StateCreator<T> {
  return (_set, get, api) => {
    const write = api.setState as (...args: unknown[]) => void;
    const store: GuardedStore = {
      origin: new Error('ストアを作った場所'),
      api,
      depth: 0,
      writes: 0,
    };
    guard.stores.push(store);
    const counted = (...args: unknown[]): void => {
      store.depth += 1;
      store.writes += 1;
      try {
        if (store.depth > MAX_DEPTH) stop(store, `購読の中の書き換えが ${String(MAX_DEPTH)} 重`);
        if (store.writes > maxWrites) stop(store, `1 つの試験で書き換えが ${String(maxWrites)} 回`);
        write(...args);
      } finally {
        store.depth -= 1;
      }
    };
    api.setState = counted;
    return create(counted, get, api);
  };
}

function stop(store: GuardedStore, what: string): never {
  const fault = `${what}を超えた。${nameOf(store)}`;
  if (!guard.faults.includes(fault)) guard.faults.push(fault);
  throw new Error(fault);
}

export function nameOf(store: GuardedStore): string {
  const lines = (store.origin.stack ?? '').split('\n');
  const line = lines.find((text) => /[\\/]src[\\/]/.test(text)) ?? '';
  return /src[\\/][^:)?]+/.exec(line)?.[0].replaceAll('\\', '/') ?? '不明';
}

export function guardedStores(): readonly GuardedStore[] {
  return guard.stores;
}

export function resetGuard(): void {
  maxWrites = MAX_WRITES;
  guard.faults.length = 0;
  for (const store of guard.stores) store.writes = 0;
}

export function allowWrites(count: number): void {
  maxWrites = count;
}

export function takeFaults(): string[] {
  return guard.faults.splice(0);
}
