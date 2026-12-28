import { createStore } from 'zustand';

import type { ConnectionDiagnosis, SocketGiveUp, SocketStatus } from '@/port/connection';
import type { ConnectionStatus } from '@/queue/connection-status';
import { createReachCheck, type ReachCheck } from '@/store/kit/reach-check';
import { createTargetScoped } from '@/store/kit/target-scoped';
import { comfyPort } from '@/store/ports/comfy-port';
import { setComfyReachability } from '@/store/ports/network-consent';
import { targetKeyOf } from '@/store/use-comfy-targets-store';
import { useSettingsStore } from '@/store/use-settings-store';

interface ConnectionState {
  readonly status: ConnectionStatus;
  readonly socketStatus: SocketStatus;
  readonly socketRetry: number;
  readonly socketTimeout: SocketGiveUp | null;
  readonly socketSuspicion: number;
  readonly diagnosis: ConnectionDiagnosis | null;
  readonly pausing: boolean;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly probe: (baseUrl: string) => Promise<boolean>;
  readonly beginConnect: () => void;
  readonly succeed: () => void;
  readonly fail: (diagnosis: ConnectionDiagnosis) => void;
  readonly markLost: () => void;
  readonly disconnect: () => void;
  readonly setSocketStatus: (status: SocketStatus) => void;
  readonly setSocketRetry: (attempt: number) => void;
  readonly timeOutSocket: (reason: SocketGiveUp) => void;
  readonly suspectSocket: () => void;
  readonly reset: () => void;
}

const INITIAL = {
  status: 'disconnected' as ConnectionStatus,
  socketStatus: 'closed' as SocketStatus,
  socketRetry: 0,
  socketTimeout: null,
  socketSuspicion: 0,
  diagnosis: null,
  pausing: false,
};

export const useConnectionStore = createTargetScoped((url) => createConnectionStore(url));

function createConnectionStore(url: string) {
  const reachCheck = reachCheckOf(url);
  return createStore<ConnectionState>()((set) => ({
    ...INITIAL,

    probe: async (baseUrl) => {
      reachCheck.reset();
      set({ status: 'connecting', diagnosis: null, socketTimeout: null });
      try {
        await comfyPort().connection.check(baseUrl);
        set({ status: 'connected', diagnosis: null });
        return true;
      } catch (error) {
        const diagnosis = await comfyPort().connection.diagnose(error, baseUrl);
        set({ status: 'failed', diagnosis });
        return false;
      }
    },
    beginConnect: () => set({ status: 'connecting', diagnosis: null, socketTimeout: null }),
    pause: () => set({ status: 'disconnected', diagnosis: null, pausing: true }),
    resume: () => set({ pausing: false }),
    succeed: () => set({ status: 'connected', diagnosis: null }),
    fail: (diagnosis) => set({ status: 'failed', diagnosis }),
    markLost: () => set({ status: 'disconnected', diagnosis: null }),
    disconnect: () => set({ status: 'disconnected', diagnosis: null, socketTimeout: 'closed' }),
    setSocketStatus: (socketStatus) =>
      set(
        socketStatus === 'open'
          ? { socketStatus, socketRetry: 0, socketTimeout: null }
          : socketStatus === 'connecting'
            ? { socketStatus, socketRetry: 0 }
            : { socketStatus },
      ),
    setSocketRetry: (socketRetry) => set({ socketRetry }),
    timeOutSocket: (socketTimeout) => set({ socketTimeout }),
    suspectSocket: () => set((state) => ({ socketSuspicion: state.socketSuspicion + 1 })),
    reset: () => set(INITIAL),
  }));
}

export function selectReachable(state: ConnectionState): boolean {
  return (
    state.status === 'connected' &&
    state.socketStatus !== 'reconnecting' &&
    state.socketTimeout === null
  );
}

export function connectedComfyUrl(): string | null {
  const { baseUrl } = useSettingsStore.getState();
  if (baseUrl.length === 0) return null;
  return useConnectionStore.of(baseUrl).getState().status === 'connected' ? baseUrl : null;
}

export function subscribeConnections(listener: () => void): () => void {
  const unsubscribes: (() => void)[] = [];
  let stopped = false;
  useConnectionStore.onEach((store) => {
    if (!stopped) unsubscribes.push(store.subscribe(listener));
  });
  return () => {
    stopped = true;
    for (const unsubscribe of unsubscribes) unsubscribe();
  };
}

const reachChecks = new Map<string, ReachCheck>();

function reachCheckOf(url: string): ReachCheck {
  const existing = reachChecks.get(url);
  if (existing !== undefined) return existing;
  const created = createReachCheck({
    check: () => {
      if (url.length === 0) return Promise.resolve(true);
      return comfyPort()
        .connection.check(url)
        .then(
          () => true,
          () => false,
        );
    },
    suspect: () => useConnectionStore.of(url).getState().suspectSocket(),
  });
  reachChecks.set(url, created);
  return created;
}

export function installComfyReachability(): void {
  for (const check of reachChecks.values()) check.reset();
  setComfyReachability({
    reachable: (url) => selectReachable(useConnectionStore.of(url).getState()),
    onUnreachable: (url) => reachCheckOf(targetKeyOf(url)).onUnreachable(),
  });
}

installComfyReachability();
