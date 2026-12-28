import type { TaskLogEntry } from '@/queue/task-log';

interface Orderable {
  readonly state: string;
  readonly number: number | null;
  readonly startedAt: number | null;
  readonly submittedAt: number | null;
}

const ACTIVE: ReadonlySet<string> = new Set(['pending', 'running']);

export function orderBySubmitted<T extends Orderable>(tasks: readonly T[]): T[] {
  return [...tasks].sort((a, b) => {
    const byTime = sortTimeOf(b) - sortTimeOf(a);
    if (byTime !== 0 && !Number.isNaN(byTime)) return byTime;
    if (a.number !== null && b.number !== null) return b.number - a.number;
    return 0;
  });
}

function sortTimeOf(task: Orderable): number {
  const time = task.submittedAt ?? task.startedAt;
  if (time !== null) return time;
  return ACTIVE.has(task.state) ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
}

export function submittedTimes(logged: readonly TaskLogEntry[]): Map<string, number> {
  const times = new Map<string, number>();
  for (const entry of logged) {
    if (entry.submittedAt !== undefined && entry.submittedAt !== null) {
      times.set(entry.promptId, entry.submittedAt);
    }
  }
  return times;
}
