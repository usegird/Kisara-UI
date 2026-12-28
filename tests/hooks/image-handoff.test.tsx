// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Workflow } from '@/graph/types';
import { useImageHandoff } from '@/hooks/run/use-image-handoff';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore, type Tab, type TabSnapshot } from '@/store/use-tabs-store';

import { loadDefinitions } from '../helpers/fixtures';
import { bareNode } from '../helpers/workflow';

const submitRun = vi.hoisted(() =>
  vi.fn(
    (_source: {
      tabId: string;
      appValues: ReadonlyMap<string, Readonly<Record<string, unknown>>>;
    }) => Promise.resolve('p1'),
  ),
);
vi.mock('@/store/run/run-submit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/store/run/run-submit')>()),
  submitRun,
}));

const output = { filename: 'out_00001_.png', subfolder: '', type: 'output' as const };

function workflowWith(widgetsValues: unknown[], appInput: boolean): Workflow {
  return {
    nodes: [bareNode({ id: 1, type: 'LoadImage', widgets_values: widgetsValues, outputs: [] })],
    links: [],
    ...(appInput ? { extra: { linearData: { inputs: [[1, 'image']] } } } : {}),
  };
}

function cardImageValue(): unknown {
  const values = useGraphStore.getState().workflow?.nodes[0]?.widgets_values;
  return Array.isArray(values) ? values[0] : undefined;
}

beforeEach(() => {
  useDefinitionsStore.of('').setState({ definitions: loadDefinitions() });
  useGraphStore.getState().loadWorkflow(workflowWith(['a.png', 'image'], true));
  useSettingsStore.setState({ baseUrl: 'http://comfy', clientId: 'c' });
  useAppValuesStore.setState({ values: new Map() });
  useTabsStore.setState({ tabs: [tabOf('t1')], activeId: 't1', snapshots: {} });
  submitRun.mockClear();
});

afterEach(() => {
  cleanup();
  useConnectionStore.of('').setState({ status: 'disconnected' });
  useSettingsStore.setState({ baseUrl: '', clientId: '' });
});

describe('画像で実行する', () => {
  it('アプリ入力にした画像の欄だけを拾い、アプリ入力にしていない欄は出さない', () => {
    expect(renderHook(() => useImageHandoff()).result.current.targets.map((x) => x.key)).toEqual([
      't1:1:image',
    ]);
    useGraphStore.getState().loadWorkflow(workflowWith(['a.png', 'image'], false));
    expect(renderHook(() => useImageHandoff()).result.current.targets).toEqual([]);
  });

  it('その実行のときだけ画像の名前を重ねて送り、アプリ入力とカードの値は変えない。つないでいなければ送らない', async () => {
    const { result } = renderHook(() => useImageHandoff());
    const target = result.current.targets[0];
    if (target === undefined) throw new Error('no target');

    await act(() => result.current.runWith(target, output));
    expect(submitRun).not.toHaveBeenCalled();

    useConnectionStore.of('').setState({ status: 'connected' });
    await act(() => result.current.runWith(target, output));
    expect(submitRun.mock.calls[0]?.[0].appValues.get('1')?.image).toBe('out_00001_.png [output]');
    expect(useAppValuesStore.getState().values.size).toBe(0);
    expect(cardImageValue()).toBe('a.png');
  });

  it('選んでいないタブの欄も「タブ名 - 見出し」で並べ、そのタブの値を変えずに実行する', async () => {
    const tabs = useTabsStore.getState().tabs;
    useTabsStore.setState({
      tabs: [...tabs, tabOf('t2'), tabOf('t3')],
      snapshots: {
        t2: snapshotOf(workflowWith(['b.png', 'image'], true), 'B'),
        t3: snapshotOf(workflowWith(['c.png', 'image'], false), 'C'),
      },
    });
    const { result } = renderHook(() => useImageHandoff());
    expect(result.current.targets.map((target) => target.key)).toEqual([
      't1:1:image',
      't2:1:image',
    ]);

    const other = result.current.targets[1];
    if (other === undefined) throw new Error('no target');
    useConnectionStore.of('').setState({ status: 'connected' });
    await act(() => result.current.runWith(other, output));
    expect(submitRun).toHaveBeenCalledTimes(1);
    expect(submitRun.mock.calls[0]?.[0].tabId).toBe('t2');
    expect(useTabsStore.getState().snapshots.t2?.appValues.size).toBe(0);
  });

  it('画像が接続先から消えていたら送らずに知らせる（ブラウザのキャッシュで見えていても）', async () => {
    const port = comfyPort();
    installComfyPort({
      ...port,
      inputImages: { ...port.inputImages, probe: () => Promise.resolve({ kind: 'gone' }) },
    });
    const { result } = renderHook(() => useImageHandoff());
    const target = result.current.targets[0];
    if (target === undefined) throw new Error('no target');
    useConnectionStore.of('').setState({ status: 'connected' });
    let outcome: string | undefined;
    await act(async () => {
      outcome = await result.current.runWith(target, { ...output, type: 'temp' });
    });
    expect(outcome).toBe('gone');
    expect(submitRun).not.toHaveBeenCalled();
    installComfyPort(port);
  });
});

function tabOf(id: string): Tab {
  const comfyUrl = useSettingsStore.getState().baseUrl;
  return { id, kind: 'workflow', comfyUrl, runSession: id, stateKey: id };
}

function snapshotOf(workflow: Workflow, name: string): TabSnapshot {
  return {
    workflow,
    name,
    savedPath: null,
    dirty: false,
    selectedNodeIds: [],
    hiddenCandidates: new Set(),
    appValues: new Map(),
  };
}
