import type { ComfyEvent } from '@/port/run';

type Listener = (event: ComfyEvent, baseUrl: string) => void;

const listeners = new Set<Listener>();

export function listenComfyEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitComfyEvent(event: ComfyEvent, baseUrl: string): void {
  for (const listener of listeners) listener(event, baseUrl);
}
