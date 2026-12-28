import type { HistoryEntry, QueueEntry } from '@/port/history';

export function startOfUnseen(entry: QueueEntry, lastFinishedAt: number | null): number | null {
  if (entry.createdAt === null) return null;
  return lastFinishedAt === null ? entry.createdAt : Math.max(entry.createdAt, lastFinishedAt);
}

export function lastFinishedOf(history: readonly HistoryEntry[]): number | null {
  let last: number | null = null;
  for (const entry of history) {
    if (entry.finishedAt !== null && (last === null || entry.finishedAt > last)) {
      last = entry.finishedAt;
    }
  }
  return last;
}
