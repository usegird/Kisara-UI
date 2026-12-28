// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LORA_FOLDER } from '@/graph/model-files';
import { parseStyleTable } from '@/graph/styles';
import { RECONNECT_PAUSE_MS, useComfyConnect } from '@/hooks/comfy/use-comfy-connection';
import { selectActiveComfyUrl, useTabsStore } from '@/store/use-tabs-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useStylesStore } from '@/store/use-styles-store';
import { useTaskLogStore } from '@/store/use-task-log-store';
import { useWildcardsStore } from '@/store/use-wildcards-store';

import { acceptTerms } from '../helpers/connection';
import { modelFile, modelFolder } from '../helpers/model-files';
import { resetTabComfyUrls, separateTargetStores } from '../helpers/targets';

const BASE = 'http://127.0.0.1:8188';
const ORIGINAL = {
  probe: useConnectionStore.of('').getState().probe,
  load: useDefinitionsStore.of('').getState().load,
};

beforeEach(() => {
  acceptTerms();
  resetTabComfyUrls();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useConnectionStore.of('').setState({ ...ORIGINAL, status: 'disconnected', pausing: false });
  useDefinitionsStore.of('').setState({ load: ORIGINAL.load });
  useModelFilesStore.of('').getState().clear();
  useQueueStore.of('').getState().clear();
  useTaskLogStore.of('').getState().clear();
  useSettingsStore.setState({ baseUrl: '' });
});

afterEach(() => separateTargetStores(false));

describe('接続し直し', () => {
  it('未接続にして一覧を未取得に戻し（中身は残す）、少しおいて接続を確かめる', async () => {
    vi.useFakeTimers();
    const probe = vi.fn(() => {
      useConnectionStore.of('').setState({ status: 'connected' });
      return Promise.resolve(true);
    });
    const load = vi.fn(() => Promise.resolve());
    useSettingsStore.setState({ baseUrl: BASE });
    useConnectionStore.of('').setState({ status: 'connected', socketStatus: 'open', probe });
    useDefinitionsStore.of('').setState({ load });
    useModelFilesStore.of('').setState({
      folders: new Map([[LORA_FOLDER, modelFolder([modelFile('a.safetensors')])]]),
    });
    useStylesStore.of('').setState({ status: 'ready', table: parseStyleTable('name,prompt\r\na,b\r\n') });
    useWildcardsStore.of('').setState({ status: 'ready', baseUrl: BASE, names: ['x'] });

    const { result } = renderHook(() => useComfyConnect());
    let done: Promise<void> = Promise.resolve();
    act(() => {
      done = result.current.connect();
    });

    expect(useConnectionStore.of('').getState().status).toBe('disconnected');
    expect(result.current.busy).toBe(true);
    const lora = useModelFilesStore.of('').getState().folders.get(LORA_FOLDER);
    expect(lora?.status).toBe('idle');
    expect(lora?.files).toHaveLength(1);
    expect(useStylesStore.of('').getState().status).toBe('idle');
    expect(useWildcardsStore.of('').getState().status).toBe('idle');
    expect(useWildcardsStore.of('').getState().names).toEqual(['x']);
    expect(probe).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECONNECT_PAUSE_MS);
      await done;
    });
    expect(probe).toHaveBeenCalledWith(BASE);
    expect(load).toHaveBeenCalledWith(BASE);
    expect(useConnectionStore.of('').getState().status).toBe('connected');
  });

  it('渡した接続先は表示しているタブの接続先にし、前の接続先のつながりは切らずに確かめる', async () => {
    separateTargetStores(true);
    const probe = vi.fn(() => Promise.resolve(false));
    useSettingsStore.setState({ baseUrl: BASE });
    useConnectionStore.of(BASE).setState({ status: 'connected', socketStatus: 'open' });
    useConnectionStore.of('http://localhost:5174').setState({ probe });

    const { result } = renderHook(() => useComfyConnect());
    await act(() => result.current.connect('http://localhost:5174'));

    expect(selectActiveComfyUrl(useTabsStore.getState())).toBe('http://localhost:5174');
    expect(useConnectionStore.of(BASE).getState().status).toBe('connected');
    expect(probe).toHaveBeenCalledWith('http://localhost:5174');
  });
});

describe('接続先の切り替え', () => {
  const TASK = {
    promptId: 'p1',
    number: 1,
    startedAt: 1,
    finishedAt: 2,
    success: true,
    outputs: [],
    name: null,
  };

  it('別の ComfyUI へ替えても、前の接続先のキューとタスクの記録は残し、替えた先は別に持つ', async () => {
    separateTargetStores(true);
    useSettingsStore.setState({ baseUrl: BASE });
    useQueueStore.of(BASE).setState({ fetchedAt: 1 });
    useTaskLogStore.of(BASE).setState({ entries: [TASK] });
    const other = 'http://192.168.0.5:8188';
    useConnectionStore.of(other).setState({ probe: vi.fn(() => Promise.resolve(false)) });

    const { result } = renderHook(() => useComfyConnect());
    await act(() => result.current.connect(other));

    expect(useQueueStore.of(BASE).getState().fetchedAt).toBe(1);
    expect(useTaskLogStore.of(BASE).getState().entries).toHaveLength(1);
    expect(useTaskLogStore.of(other).getState().entries).toEqual([]);
  });
});
