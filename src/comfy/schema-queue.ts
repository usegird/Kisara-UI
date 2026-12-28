import { sessionOf } from '@/comfy/schema';
import { finiteNumber, isRecord, isUnknownArray, stringOr } from '@/lib/guards';
import type { QueueEntry, QueueSnapshot } from '@/port/history';

export function parseQueue(raw: unknown): QueueSnapshot {
  if (!isRecord(raw)) return { running: [], pending: [] };

  return {
    running: parseQueueList(raw.queue_running),
    pending: parseQueueList(raw.queue_pending),
  };
}

function parseQueueList(value: unknown): QueueEntry[] {
  if (!isUnknownArray(value)) return [];

  const entries: QueueEntry[] = [];
  for (const item of value) {
    if (!isUnknownArray(item)) continue;

    const promptId = stringOr(item[1], null);
    if (promptId === null) continue;

    const extra = item[3];
    entries.push({
      promptId,
      number: finiteNumber(item[0]),
      createdAt: isRecord(extra) ? finiteNumber(extra.create_time) : null,
      session: sessionOf(extra),
      raw: { prompt: item },
    });
  }
  return entries;
}
