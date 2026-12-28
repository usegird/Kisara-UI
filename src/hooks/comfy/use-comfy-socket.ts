import type { StateOf } from '@/store/kit/target-scoped';
import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import type { EventConnection } from '@/port/comfy-port';
import { timeoutMessage } from '@/queue/execution';
import { hasRunInFlight } from '@/queue/execution-state';
import { RECONNECT_POLICY } from '@/queue/reconnect-policy';
import { retryFailedLists } from '@/store/kit/list-retry';
import { comfyPort } from '@/store/ports/comfy-port';
import { emitComfyEvent } from '@/store/run/comfy-event-listeners';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useNodePacksStore } from '@/store/use-node-packs-store';
import { useQueueStore } from '@/store/use-queue-store';

export const FULL_REFRESH_GAP_MS = 60_000;

export function useComfySocket(baseUrl: string, clientId: string, enabled: boolean): void {
  const execution = useExecutionStore.of(baseUrl);
  const connection = useConnectionStore.of(baseUrl);
  const { applyEvent, markUnknown } = useStore(execution, useShallow(selectSocketActions));
  const { setSocketStatus, setSocketRetry, timeOutSocket, markLost } = useStore(
    connection,
    useShallow(selectConnectionActions),
  );
  const suspicion = useStore(connection, (state) => state.socketSuspicion);
  const socketRef = useRef<EventConnection | null>(null);

  useEffect(() => {
    if (!enabled || baseUrl.length === 0) return;

    let opened = false;
    let fullAt = Date.now();
    const socket = comfyPort().events.connect({
      baseUrl,
      clientId,
      onEvent: (event) => {
        if (event.type === 'manager_queue') {
          useNodePacksStore.of(baseUrl).getState().applyQueueStatus(event);
          return;
        }
        applyEvent(event);
        emitComfyEvent(event, baseUrl);
      },
      onStatus: (status) => {
        setSocketStatus(status);
        if (status !== 'open') return;
        retryFailedLists(baseUrl, Date.now());
        if (opened) {
          const full = Date.now() - fullAt >= FULL_REFRESH_GAP_MS;
          if (full) fullAt = Date.now();
          void useQueueStore.of(baseUrl).getState().refresh(baseUrl, full);
        }
        opened = true;
      },
      onRetry: setSocketRetry,
      reconnect: RECONNECT_POLICY,
      countsDrop: () => {
        const queue = useQueueStore.of(baseUrl).getState();
        const queued = queue.running.length + queue.pending.length;
        return hasRunInFlight(execution.getState().status, queued);
      },
      onGiveUp: (reason) => {
        timeOutSocket(reason);
        markUnknown(timeoutMessage(reason));
        markLost();
      },
    });

    socketRef.current = socket;

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [
    baseUrl,
    execution,
    clientId,
    enabled,
    applyEvent,
    setSocketStatus,
    setSocketRetry,
    timeOutSocket,
    markUnknown,
    markLost,
  ]);

  useEffect(() => {
    if (suspicion > 0) socketRef.current?.suspect();
  }, [suspicion]);
}

function selectSocketActions(state: StateOf<typeof useExecutionStore>) {
  return { applyEvent: state.applyEvent, markUnknown: state.markUnknown };
}

function selectConnectionActions(state: StateOf<typeof useConnectionStore>) {
  return {
    setSocketStatus: state.setSocketStatus,
    setSocketRetry: state.setSocketRetry,
    timeOutSocket: state.timeOutSocket,
    markLost: state.markLost,
  };
}
