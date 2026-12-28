// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useWorkflowToolsLoad } from '@/hooks/chat/use-workflow-tools-load';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { EMPTY_SNAPSHOT, useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowToolsStore } from '@/store/use-workflow-tools-store';

import { loadDefinitions } from '../helpers/fixtures';

const AFTER_RELOAD_MS = 400;
const QUIET_MS = 1000;

const realRefresh = useWorkflowToolsStore.getState().refresh;

beforeEach(() => {
  vi.useFakeTimers();
  useSettingsStore.setState({ baseUrl: 'http://comfy' });
  useConnectionStore.of('').setState({ status: 'connected' });
  useDefinitionsStore.of('').setState({ definitions: loadDefinitions() });
  useTabsStore.setState({ tabs: [], snapshots: {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useWorkflowToolsStore.setState({ refresh: realRefresh });
  useTabsStore.setState({ tabs: [], snapshots: {} });
  useDefinitionsStore.of('').setState({ definitions: new Map() });
});

describe('呼べるワークフローの定義の読み直し', () => {
  it('出したときに読み、タブの中身が変わると少し待って 1 回読み直し、その後は読まない', () => {
    const refresh = vi.fn();
    useWorkflowToolsStore.setState({ refresh });
    renderHook(() => useWorkflowToolsLoad());
    expect(refresh).toHaveBeenCalledTimes(1);
    useTabsStore.setState({ snapshots: { w1: { ...EMPTY_SNAPSHOT, name: 'a' } } });
    useTabsStore.setState({ snapshots: { w1: { ...EMPTY_SNAPSHOT, name: 'b' } } });
    vi.advanceTimersByTime(AFTER_RELOAD_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(QUIET_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('つないでいなければ読まず、つなぐと読む', () => {
    const refresh = vi.fn();
    useWorkflowToolsStore.setState({ refresh });
    useConnectionStore.of('').setState({ status: 'disconnected' });
    const { rerender } = renderHook(() => useWorkflowToolsLoad());
    expect(refresh).not.toHaveBeenCalled();
    useConnectionStore.of('').setState({ status: 'connected' });
    rerender();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
