import { useStore, type StoreApi } from 'zustand';

import { storeKeyOf } from '@/store/kit/target-key';

export interface TargetScoped<S> {
  <T>(selector: (state: S) => T): T;
  readonly of: (url: string) => StoreApi<S>;
  readonly useOf: <T>(url: string, selector: (state: S) => T) => T;
  readonly onEach: (setup: (store: StoreApi<S>, url: string) => void) => void;
  readonly entries: () => readonly (readonly [string, StoreApi<S>])[];
}

export type StateOf<T> = T extends TargetScoped<infer S> ? S : never;

let usePlacedTarget: () => string = () => '';

export function installPlacedTarget(hook: () => string): void {
  usePlacedTarget = hook;
}

export function createTargetScoped<S>(create: (url: string) => StoreApi<S>): TargetScoped<S> {
  const stores = new Map<string, StoreApi<S>>();
  const setups: ((store: StoreApi<S>, url: string) => void)[] = [];

  const of = (url: string): StoreApi<S> => {
    const key = storeKeyOf(url);
    const existing = stores.get(key);
    if (existing !== undefined) return existing;
    const store = create(key);
    stores.set(key, store);
    for (const setup of setups) setup(store, key);
    return store;
  };

  function useScoped<T>(selector: (state: S) => T): T {
    return useStore(of(usePlacedTarget()), selector);
  }

  return Object.assign(useScoped, {
    of,
    useOf: <T>(url: string, selector: (state: S) => T): T => useStore(of(url), selector),
    onEach: (setup: (store: StoreApi<S>, url: string) => void) => {
      setups.push(setup);
      for (const [url, store] of stores) setup(store, url);
    },
    entries: () => [...stores],
  });
}
