import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import type { Workflow } from '@/graph/types';
import type { WorkflowTool } from '@/graph/workflow-tool';
import { runUnrecorded } from '@/store/slices/graph-kit';
import { useGraphStore, type GraphState } from '@/store/use-graph-store';

import { node } from '../helpers/workflow';

const image = (id: number, x: number, links: number[], link: number | null) =>
  node(id, 'A', {
    pos: [x, 0],
    size: [200, 100],
    inputs: [{ name: 'image', type: 'IMAGE', link }],
    outputs: [{ name: 'IMAGE', type: 'IMAGE', links }],
  });

const THREE_NODES: Workflow = {
  nodes: [image(1, 300, [1], null), image(2, 600, [], 1), image(3, 0, [], null)],
  links: [[1, 1, 0, 2, 0, 'IMAGE']],
};

const TOOL: WorkflowTool = { name: 'draw', description: '', params: [], outputs: [] };

afterEach(() => {
  useGraphStore.getState().clear();
});

describe('編集の取り消し', () => {
  it.each<[string, (graph: GraphState) => void]>([
    ['コメント', (graph) => graph.setTitle(1, 'メモ')],
    ['折りたたみ', (graph) => graph.toggleCollapsed(1)],
    ['色', (graph) => graph.updateNodeSettings(1, { color: '#111111', bgcolor: '#222222' })],
    ['バイパス', (graph) => graph.setNodesBypassed([1], true)],
    ['並べ替え', (graph) => graph.moveNode(1, 3)],
    ['処理順に並べる', (graph) => graph.sortByProcessing(true)],
    ['結線', (graph) => graph.connect(1, 0, 3, 0)],
    ['結線を外す', (graph) => graph.disconnect(1)],
    ['グループにする', (graph) => graph.groupNodes([1, 2])],
    ['アプリ入力にする', (graph) => graph.toggleAppInput(1, 'text')],
    ['LLM からの呼び出し設定', (graph) => graph.setWorkflowTool(TOOL)],
  ])('%sを 1 手で戻し、やり直せる', (_name, edit) => {
    useGraphStore.getState().loadWorkflow(THREE_NODES);
    const before = useGraphStore.getState().workflow;
    edit(useGraphStore.getState());
    const after = useGraphStore.getState().workflow;
    expect(after).not.toEqual(before);

    expect(useGraphStore.getState().undo()).toBe(true);
    expect(useGraphStore.getState().workflow).toEqual(before);
    expect(useGraphStore.getState().undo()).toBe(false);
    useGraphStore.getState().redo();
    expect(useGraphStore.getState().workflow).toEqual(after);
  });

  it('続けて書く操作は 1 手にまとめ、間が空いたら分ける。元へ戻したら手を残さない', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const paint = (bgcolor: string): void =>
      useGraphStore.getState().updateNodeSettings(1, { bgcolor });
    const moves = (): number => useGraphStore.getState().history.past.length;
    useGraphStore.getState().loadWorkflow(THREE_NODES);

    paint('#111111');
    paint('#222222');
    expect(moves()).toBe(1);
    vi.advanceTimersByTime(2000);
    paint('#333333');
    expect(moves()).toBe(2);
    paint('#222222');
    expect(moves()).toBe(1);
  });

  it('中身が変わらない編集・subgraph の開閉・自動の書き換えは手に数えない', () => {
    useGraphStore.getState().loadWorkflow(THREE_NODES);
    useGraphStore.getState().setTitle(1, 'メモ');
    useGraphStore.getState().setTitle(1, 'メモ');
    useGraphStore.getState().setSubgraphOpen(1, true);
    runUnrecorded(() => useGraphStore.getState().setTitle(2, '自動'));
    expect(useGraphStore.getState().history.past).toHaveLength(1);
  });

  it('何も変えない編集で未保存の印を消さない', () => {
    useGraphStore.getState().loadWorkflow(THREE_NODES);
    useGraphStore.getState().setTitle(1, 'メモ');
    useGraphStore.getState().removeNodes([]);
    expect(useGraphStore.getState().dirty).toBe(true);
  });
});
