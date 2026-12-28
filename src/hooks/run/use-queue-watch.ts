import { useEffect } from 'react';

import { hasRunInFlight } from '@/queue/execution-state';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useQueueStore } from '@/store/use-queue-store';

export const WATCH_INTERVAL_MS = 5_000;

export function useQueueWatch(baseUrl: string): void {
  const connected = useConnectionStore.useOf(baseUrl, (state) => state.status === 'connected');
  const socketStatus = useConnectionStore.useOf(baseUrl, (state) => state.socketStatus);
  const timedOut = useConnectionStore.useOf(baseUrl, (state) => state.socketTimeout !== null);
  const suspectSocket = useConnectionStore.useOf(baseUrl, (state) => state.suspectSocket);

  const refresh = useQueueStore.useOf(baseUrl, (state) => state.refresh);
  const poll = useQueueStore.useOf(baseUrl, (state) => state.poll);
  const running = useQueueStore.useOf(baseUrl, (state) => state.running);
  const pending = useQueueStore.useOf(baseUrl, (state) => state.pending);
  const history = useQueueStore.useOf(baseUrl, (state) => state.history);
  const fetchedAt = useQueueStore.useOf(baseUrl, (state) => state.fetchedAt);
  const requestedAt = useQueueStore.useOf(baseUrl, (state) => state.requestedAt);

  const status = useExecutionStore.useOf(baseUrl, (state) => state.status);
  const queueRemaining = useExecutionStore.useOf(baseUrl, (state) => state.queueRemaining);
  const reconcile = useExecutionStore.useOf(baseUrl, (state) => state.reconcile);

  useEffect(() => {
    if (!connected) return;
    void refresh(baseUrl);
  }, [connected, baseUrl, refresh, status, queueRemaining, socketStatus]);

  const inFlight = hasRunInFlight(status, running.length + pending.length);

  useEffect(() => {
    if (!connected || !inFlight || timedOut) return;

    const tick = async (): Promise<void> => {
      if ((await poll(baseUrl)) === 'unreachable') suspectSocket();
    };
    const timer = setInterval(() => void tick(), WATCH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [connected, inFlight, timedOut, baseUrl, poll, suspectSocket]);

  useEffect(() => {
    if (fetchedAt === null) return;

    reconcile({
      active: [...running, ...pending].map((entry) => entry.promptId),
      finished: history,
      requestedAt: requestedAt ?? fetchedAt,
    });
  }, [fetchedAt, requestedAt, running, pending, history, reconcile]);
}
