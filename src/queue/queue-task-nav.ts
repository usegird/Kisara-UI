import type { QueueTask } from '@/queue/queue-tasks';

const SETTLED: ReadonlySet<QueueTask['state']> = new Set(['done', 'failed', 'unknown']);

export function followTarget(tasks: readonly QueueTask[]): string | null {
  return tasks.find((task) => SETTLED.has(task.state))?.promptId ?? null;
}

export function adjacentTask(
  tasks: readonly QueueTask[],
  promptId: string | null,
  direction: number,
): QueueTask | null {
  if (promptId === null) return null;

  const at = tasks.findIndex((task) => task.promptId === promptId);
  if (at < 0) return null;

  return tasks[at + direction] ?? null;
}

export function progressRatio(task: QueueTask): number | null {
  if (!task.progress || task.progress.max <= 0) return null;

  return Math.min(1, Math.max(0, task.progress.value / task.progress.max));
}
