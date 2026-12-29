// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';

import { MEGABYTE } from '@/lib/file-size';
import { startPaneCleanup } from '@/store/chat/pane-chat';
import { installTheme } from '@/store/install/install-theme';
import { registerHolder } from '@/store/kit/memory-budget';
import { startBackupCleanupCheck } from '@/store/persist/backup-cleanup';
import { startChatPersist } from '@/store/persist/chat-persist';
import { startLibraryBackup } from '@/store/persist/library-backup';
import { startSessionPersist } from '@/store/persist/session';
import { startToolRunWatch } from '@/store/run/workflow-tool-watch';
import { useOutputImagesStore } from '@/store/use-output-images-store';
import { startKeepingChatTab } from '@/store/use-tabs-store';
import { useTaskLogStore } from '@/store/use-task-log-store';

import { historyEntry } from '../helpers/queue';
import { guardedStores, nameOf, takeFaults, type GuardedStore } from '../helpers/store-guard';
import { separateTargetStores } from '../helpers/targets';

const TARGETS = ['', 'http://first', 'http://second'];
const SETTLE_MS = 10_000;
const MAX_WRITES_PER_CHANGE = 4;

const stops: (() => void)[] = [];

beforeAll(async () => {
  separateTargetStores(true);
  const modules = import.meta.glob('/src/store/**/*.ts');
  const loaded = await Promise.all(Object.values(modules).map((load) => load()));
  const scoped = loaded
    .flatMap((module) => Object.values(module as Record<string, unknown>))
    .filter(isTargetScoped);
  expect(scoped.length).toBeGreaterThan(0);
  for (const { of } of scoped) for (const url of TARGETS) of(url);
});

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});
afterAll(() => {
  for (const stop of stops) stop();
  separateTargetStores(false);
});

function isTargetScoped(value: unknown): value is { readonly of: (url: string) => unknown } {
  return typeof value === 'function' && 'of' in value && 'onEach' in value;
}

function copyOf(value: unknown): object | null {
  if (Array.isArray(value)) return (value as unknown[]).slice();
  if (value instanceof Map) return new Map(value);
  if (value instanceof Set) return new Set(value);
  if (typeof value !== 'object' || value === null) return null;
  const parent: unknown = Object.getPrototypeOf(value);
  return parent === null || Object.getPrototypeOf(parent) === null ? { ...value } : null;
}

async function writesAfter(change: () => void): Promise<Map<GuardedStore, number>> {
  const before = new Map(guardedStores().map((store) => [store, store.writes]));
  change();
  await vi.advanceTimersByTimeAsync(SETTLE_MS);
  return new Map(guardedStores().map((store) => [store, store.writes - (before.get(store) ?? 0)]));
}

async function findLoops(): Promise<string[]> {
  const loops: string[] = [];
  for (const store of [...guardedStores()]) {
    const state = store.api.getState();
    if (typeof state !== 'object' || state === null) continue;
    for (const [key, value] of Object.entries(state)) {
      const copy = copyOf(value);
      if (copy === null) continue;
      let thrown = '';
      const writes = await writesAfter(() => {
        try {
          store.api.setState({ [key]: copy });
        } catch (error) {
          thrown = String(error);
        }
      });
      const many = [...writes].filter(([, count]) => count > MAX_WRITES_PER_CHANGE);
      const where = `${nameOf(store)} の ${key}`;
      loops.push(
        ...many.map(([other, count]) => `${where} → ${nameOf(other)} ${String(count)} 回`),
      );
      if (thrown.length > 0) loops.push(`${where}: ${thrown}`);
    }
  }
  return loops;
}

function fillMemory(): void {
  TARGETS.forEach((url, index) => {
    const id = `p${String(index)}`;
    useTaskLogStore
      .of(url)
      .getState()
      .record([historyEntry(id, index + 1)], { [id]: { prompt: [1, id, {}] } });
  });
  const held = { src: 'blob:x', bytes: MEGABYTE, order: 1, modifiedAt: null };
  useOutputImagesStore.setState({ images: new Map([['http://first/view', held]]) });
  const filler = { key: 'filler', bytes: 512 * MEGABYTE, order: Number.MAX_SAFE_INTEGER };
  registerHolder('test-filler', { held: () => [filler], release: () => undefined });
}

describe('ストアの書き換えが止まる', () => {
  it('どのストアのどの項目を書き換えても、波及した書き換えが止まる', async () => {
    stops.push(startSessionPersist(), startChatPersist(), startPaneCleanup(), startLibraryBackup());
    stops.push(startBackupCleanupCheck(), installTheme());
    startKeepingChatTab();
    startToolRunWatch();

    expect(await findLoops()).toEqual([]);
  });

  it('持つ量の上限を超えた状態で書き換えても止まる', async () => {
    fillMemory();
    expect(await findLoops()).toEqual([]);
  });
});

describe('終わらない輪の見張り', () => {
  it('購読の中で自分を書き換え続ける輪を、スタックがあふれる前に落とす', () => {
    const useLoop = create<{ list: number[] }>()(() => ({ list: [] }));
    useLoop.subscribe((state) => useLoop.setState({ list: [...state.list] }));
    expect(() => useLoop.setState({ list: [1] })).toThrow(/重を超えた/);
    expect(takeFaults()).toHaveLength(1);
  });

  it('待ちを挟んで続く輪を、試験が固まる前に落とす', async () => {
    const useLoop = create<{ list: number[] }>()(() => ({ list: [] }));
    const run = async (): Promise<void> => {
      for (;;) {
        await Promise.resolve();
        useLoop.setState({ list: [] });
      }
    };
    await expect(run()).rejects.toThrow(/回を超えた/);
    expect(takeFaults()).toHaveLength(1);
  });
});
