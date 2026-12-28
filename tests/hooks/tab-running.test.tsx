// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useTabRunning } from '@/hooks/run/use-tab-running';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { queueEntry } from '../helpers/queue';

const initialTabs = useTabsStore.getState();
const initialQueue = useQueueStore.of('').getState();
const initialExecution = useExecutionStore.of('').getState();

beforeEach(() => {
  useTabsStore.setState({
    tabs: [
      { id: 'a', kind: 'workflow', comfyUrl: '', runSession: 'sa' },
      { id: 'b', kind: 'workflow', comfyUrl: '', runSession: 'sb' },
    ],
    activeId: 'a',
  });
  useConnectionStore.of('').setState({ socketTimeout: null });
});

afterEach(() => {
  cleanup();
  useTabsStore.setState(initialTabs, true);
  useQueueStore.of('').setState(initialQueue, true);
  useExecutionStore.of('').setState(initialExecution, true);
});

describe('タブごとの実行中', () => {
  it('実行中のタスクを投げたセッションのタブだけが実行中になる', () => {
    useQueueStore.of('').setState({ running: [queueEntry('p1', 1, null, 'sb')], pending: [] });

    expect(renderHook(() => useTabRunning('a')).result.current).toBe(false);
    expect(renderHook(() => useTabRunning('b')).result.current).toBe(true);
  });

  it('手元の実行はキューの待ちに居る間もそのセッションで見分ける', () => {
    useQueueStore.of('').setState({ running: [], pending: [queueEntry('p2', 2, null, 'sa')] });
    useExecutionStore.of('').setState({ status: 'running', promptId: 'p2' });

    expect(renderHook(() => useTabRunning('a')).result.current).toBe(true);
    expect(renderHook(() => useTabRunning('b')).result.current).toBe(false);
  });

  it('通知がタイムアウトしたら回さない', () => {
    useQueueStore.of('').setState({ running: [queueEntry('p1', 1, null, 'sa')], pending: [] });
    useConnectionStore.of('').setState({ socketTimeout: 'retries' });

    expect(renderHook(() => useTabRunning('a')).result.current).toBe(false);
  });
});
