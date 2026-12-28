import type { QueueTask } from '@/queue/queue-tasks';
import type { TaskLogEntry } from '@/queue/task-log';

export function withInputImages(tasks: QueueTask[], logged: readonly TaskLogEntry[]): QueueTask[] {
  const inputs = new Map(
    logged.flatMap((entry) =>
      entry.inputImage === undefined ? [] : [[entry.promptId, entry.inputImage] as const],
    ),
  );
  if (inputs.size === 0) return tasks;
  return tasks.map((task) => {
    const inputImage = inputs.get(task.promptId);
    const active = task.state === 'pending' || task.state === 'running';
    return inputImage !== undefined && active ? { ...task, inputImage } : task;
  });
}
