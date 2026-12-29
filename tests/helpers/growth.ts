import { collectGarbage } from './leak';
import { allowWrites, guardedStores, nameOf } from './store-guard';

const WARM_ROUNDS = 520;
const ROUNDS = 40;
const GROWTH_RATIO = 0.5;

interface Seen {
  readonly ref: WeakRef<Map<unknown, unknown> | Set<unknown>>;
  readonly origin: string;
  readonly before: number;
  rounds: number;
  lastRound: number;
}

export async function growingAfter(round: (index: number) => Promise<void>): Promise<string[]> {
  allowWrites(Number.POSITIVE_INFINITY);
  for (let index = 0; index < WARM_ROUNDS; index += 1) await round(index);

  await collectGarbage();
  const states = new Map(guardedStores().map((store) => [store, sizesOf(store.api.getState())]));
  const urls = trackUrls();
  const collections = trackCollections();
  for (let index = 0; index < ROUNDS; index += 1) {
    collections.next();
    await round(WARM_ROUNDS + index);
  }
  collections.stop();
  await collectGarbage();
  urls.stop();

  const limit = ROUNDS * GROWTH_RATIO;
  const found = new Set<string>();
  for (const [store, before] of states) {
    for (const [key, size] of Object.entries(sizesOf(store.api.getState()))) {
      if (size - (before[key] ?? 0) >= limit) found.add(`${nameOf(store)} ${key}`);
    }
  }
  for (const { ref, before, origin, rounds } of collections.seen()) {
    if (rounds >= limit && (ref.deref()?.size ?? 0) - before >= limit) found.add(origin);
  }
  if (urls.kept() >= limit) found.add('createObjectURL');
  return [...found].sort();
}

function sizesOf(state: unknown): Record<string, number> {
  if (typeof state !== 'object' || state === null) return {};
  const entries = Object.entries(state).filter(([, value]) => typeof value !== 'function');
  return Object.fromEntries(entries.map(([key, value]) => [key, countOf(value, new Set())]));
}

function countOf(value: unknown, seen: Set<object>): number {
  if (typeof value !== 'object' || value === null || seen.has(value)) return 0;
  seen.add(value);
  const children =
    value instanceof Map || value instanceof Set ? [...value.values()] : Object.values(value);
  return children.reduce<number>((sum, child) => sum + 1 + countOf(child, seen), 0);
}

interface CollectionTracker {
  readonly next: () => void;
  readonly stop: () => void;
  readonly seen: () => readonly Seen[];
}

function trackCollections(): CollectionTracker {
  const seen: Seen[] = [];
  const known = new WeakMap<object, Seen | 'ignored'>();
  let round = 0;
  const note = (target: Map<unknown, unknown> | Set<unknown>): void => {
    const entry = known.get(target);
    if (entry === 'ignored') return;
    if (entry !== undefined) {
      if (entry.lastRound !== round) entry.rounds += 1;
      entry.lastRound = round;
      return;
    }
    const origin = callerOf(new Error('足した場所').stack ?? '');
    const first = origin === null ? null : { ref: new WeakRef(target), origin };
    if (first === null) {
      known.set(target, 'ignored');
      return;
    }
    const added: Seen = { ...first, before: target.size, rounds: 1, lastRound: round };
    known.set(target, added);
    seen.push(added);
  };
  const set = Reflect.get(Map.prototype, 'set') as (key: unknown, value: unknown) => unknown;
  const add = Reflect.get(Set.prototype, 'add') as (value: unknown) => unknown;
  Map.prototype.set = function (this: Map<unknown, unknown>, key: unknown, value: unknown) {
    note(this);
    set.call(this, key, value);
    return this;
  };
  Set.prototype.add = function (this: Set<unknown>, value: unknown) {
    note(this);
    add.call(this, value);
    return this;
  };
  return {
    seen: () => seen,
    next: () => {
      round += 1;
    },
    stop: () => {
      Object.assign(Map.prototype, { set });
      Object.assign(Set.prototype, { add });
    },
  };
}

function callerOf(stack: string): string | null {
  const line = stack
    .split('\n')
    .find((text) => /^\s*at /.test(text) && !text.includes('growth.ts'));
  return /src[\\/][^:)?]+/.exec(line ?? '')?.[0].replaceAll('\\', '/') ?? null;
}

function trackUrls(): { readonly stop: () => void; readonly kept: () => number } {
  const real = { create: URL.createObjectURL.bind(URL), revoke: URL.revokeObjectURL.bind(URL) };
  let kept = 0;
  URL.createObjectURL = (blob) => {
    kept += 1;
    return real.create(blob);
  };
  URL.revokeObjectURL = (url) => {
    kept -= 1;
    real.revoke(url);
  };
  return {
    kept: () => kept,
    stop: () => Object.assign(URL, { createObjectURL: real.create, revokeObjectURL: real.revoke }),
  };
}
