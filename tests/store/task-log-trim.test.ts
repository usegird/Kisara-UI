import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MEGABYTE } from '@/lib/file-size';
import { registerHolder } from '@/store/kit/memory-budget';
import { useTaskLogStore } from '@/store/use-task-log-store';

import { historyEntry } from '../helpers/queue';
import { separateTargetStores } from '../helpers/targets';

const FIRST = 'http://first';
const SECOND = 'http://second';

function record(baseUrl: string, promptId: string, startedAt: number): void {
  useTaskLogStore
    .of(baseUrl)
    .getState()
    .record([historyEntry(promptId, startedAt)], { [promptId]: { prompt: [1, promptId, {}] } });
}

const entriesOf = (baseUrl: string) => useTaskLogStore.of(baseUrl).getState().entries;

function fillBudget(): void {
  const filler = { key: 'filler', bytes: 512 * MEGABYTE, order: Number.MAX_SAFE_INTEGER };
  registerHolder('test-filler', { held: () => [filler], release: () => undefined });
}

function emptyBudget(): void {
  registerHolder('test-filler', { held: () => [], release: () => undefined });
}

describe('持つ量の上限を超えたときの、応答の手放し', () => {
  beforeEach(() => {
    separateTargetStores(true);
    for (const url of [FIRST, SECOND]) useTaskLogStore.of(url).getState().clear();
  });
  afterEach(() => {
    emptyBudget();
    separateTargetStores(false);
  });

  it('手放す応答が後の接続先だけにあっても、呼び直しが続かずに終わる', () => {
    record(FIRST, 'a', 1);
    useTaskLogStore.of(FIRST).setState((state) => ({
      entries: state.entries.map((entry) => ({ ...entry, raw: undefined })),
    }));
    const before = entriesOf(FIRST);
    fillBudget();

    record(SECOND, 'b', 2);

    expect(entriesOf(SECOND)[0]?.promptId).toBe('b');
    expect(entriesOf(SECOND)[0]?.raw).toBeUndefined();
    expect(entriesOf(FIRST)).toBe(before);
  });

  it('両方の接続先に手放す応答があれば、どちらも手放す', () => {
    record(FIRST, 'a', 1);
    record(SECOND, 'b', 2);
    fillBudget();

    record(SECOND, 'c', 3);

    const raws = [...entriesOf(FIRST), ...entriesOf(SECOND)].map((entry) => entry.raw);
    expect(raws).toEqual([undefined, undefined, undefined]);
  });
});
