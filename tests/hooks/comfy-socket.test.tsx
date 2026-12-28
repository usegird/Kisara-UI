// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FULL_REFRESH_GAP_MS, useComfySocket } from '@/hooks/comfy/use-comfy-socket';
import type { SocketGiveUp, SocketStatus } from '@/port/connection';
import { useConnectionStore } from '@/store/use-connection-store';
import { useQueueStore } from '@/store/use-queue-store';

const statuses = vi.hoisted(() => ({
  notify: (_status: SocketStatus): void => {},
  giveUp: (_reason: SocketGiveUp): void => {},
}));
vi.mock('@/comfy/ws', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/ws')>()),
  connectComfySocket: (options: {
    onStatus: (status: SocketStatus) => void;
    onGiveUp?: (reason: SocketGiveUp) => void;
  }) => {
    statuses.notify = options.onStatus;
    statuses.giveUp = options.onGiveUp ?? (() => {});
    return { status: () => 'open', suspect: () => {}, close: () => {} };
  },
}));

const ORIGINAL_REFRESH = useQueueStore.of('').getState().refresh;

afterEach(() => {
  cleanup();
  useQueueStore.of('').setState({ refresh: ORIGINAL_REFRESH });
});

describe('通知の口', () => {
  it('最初は取り直さず、張り直して開いたら取り直す。全件は間を置いてから', () => {
    vi.useFakeTimers();
    try {
      const refresh = vi.fn(() => Promise.resolve());
      useQueueStore.of('').setState({ refresh });
      renderHook(() => useComfySocket('http://comfy.test', 'client', true));

      statuses.notify('open');
      expect(refresh).not.toHaveBeenCalled();

      statuses.notify('reconnecting');
      statuses.notify('open');
      expect(refresh).toHaveBeenLastCalledWith('http://comfy.test', false);

      vi.advanceTimersByTime(FULL_REFRESH_GAP_MS);
      statuses.notify('reconnecting');
      statuses.notify('open');
      expect(refresh).toHaveBeenLastCalledWith('http://comfy.test', true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('張り直しを諦めたら、理由を残して接続の状態を未接続に落とす', () => {
    useConnectionStore.of('').setState({ status: 'connected', socketTimeout: null });
    renderHook(() => useComfySocket('http://comfy.test', 'client', true));
    statuses.giveUp('retries');
    const state = useConnectionStore.of('').getState();
    expect(state.status).toBe('disconnected');
    expect(state.socketTimeout).toBe('retries');
    useConnectionStore.of('').getState().reset();
  });
});
