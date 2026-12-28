// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useQueueWatch, WATCH_INTERVAL_MS } from '@/hooks/run/use-queue-watch';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useQueueStore, type QueuePollResult } from '@/store/use-queue-store';
import { useSettingsStore } from '@/store/use-settings-store';

const ORIGINAL = { poll: useQueueStore.of('').getState().poll, refresh: useQueueStore.of('').getState().refresh };

let poll: ReturnType<typeof vi.fn<(baseUrl: string) => Promise<QueuePollResult>>>;

beforeEach(() => {
  vi.useFakeTimers();
  poll = vi.fn((): Promise<QueuePollResult> => Promise.resolve('unreachable'));
  useSettingsStore.setState({ baseUrl: 'http://127.0.0.1:8188' });
  useQueueStore.of('').setState({ poll, refresh: () => Promise.resolve() });
  useConnectionStore.of('').setState({
    status: 'connected',
    socketStatus: 'open',
    socketTimeout: null,
    socketSuspicion: 0,
  });
  useExecutionStore.of('').setState({ status: 'running' });
});

afterEach(() => {
  vi.useRealTimers();
  useQueueStore.of('').setState(ORIGINAL);
  useConnectionStore.of('').getState().reset();
  useExecutionStore.of('').getState().reset();
});

async function tick(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(WATCH_INTERVAL_MS);
  });
}

describe('実行中の見張り', () => {
  it('届かなければ通知の口を疑う。取れた・届いたが読めないときは疑わない', async () => {
    renderHook(() => useQueueWatch('http://127.0.0.1:8188'));

    await tick();
    expect(useConnectionStore.of('').getState().socketSuspicion).toBe(1);

    poll.mockImplementation(() => Promise.resolve('ok'));
    await tick();
    poll.mockImplementation(() => Promise.resolve('failed'));
    await tick();
    expect(useConnectionStore.of('').getState().socketSuspicion).toBe(1);
  });

  it('通知を諦めたら（タイムアウト）問い合わせない', async () => {
    useConnectionStore.of('').setState({ socketStatus: 'closed', socketTimeout: 'retries' });
    renderHook(() => useQueueWatch('http://127.0.0.1:8188'));

    await tick();
    expect(poll).not.toHaveBeenCalled();
  });
});
