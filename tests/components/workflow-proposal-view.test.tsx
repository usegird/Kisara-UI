// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FlowCanvas } from '@/components/comfy/flow/FlowCanvas';
import { ProposalBar } from '@/components/comfy/ProposalBar';
import type { Workflow } from '@/graph/types';
import { createDraft } from '@/graph/workflow-edit/edit-apply';
import { resetStats, statCount } from '@/lib/perf-stats';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { setupFlowCanvas } from '../helpers/flow-canvas';
import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';

const NOTE = definition('Memo', [widget('text', 'STRING')], { outputNode: true });

const tabId = (): string => useTabsStore.getState().activeId;
const workflowNow = (): Workflow => {
  const { workflow } = useGraphStore.getState();
  if (workflow === null) throw new Error('ワークフローが無い');
  return workflow;
};

function propose(): void {
  const base = workflowNow();
  const [first] = base.nodes;
  if (first === undefined) throw new Error('ノードが無い');
  const next = { ...base, nodes: [{ ...first, widgets_values: ['新しい文'] }] };
  useWorkflowProposalStore.getState().put(tabId(), {
    base,
    baseValues: new Map(),
    draft: createDraft(next, new Map()),
    newName: null,
  });
}

setupFlowCanvas();

beforeEach(() => {
  useDefinitionsStore.of('').setState({ definitions: definitionMap(NOTE) });
  useWorkflowProposalStore.setState({ proposals: {}, decisions: {} });
  useAppValuesStore.getState().clear();
  useGraphStore.getState().loadWorkflow({ nodes: [], links: [] }, 'base');
  useGraphStore.getState().addNode(NOTE);
  useGraphStore.getState().addNode(NOTE);
});

afterEach(cleanup);

function renderBoth(): void {
  render(
    <>
      <ProposalBar />
      <FlowCanvas />
    </>,
  );
}

describe('変更案のプレビュー', () => {
  it('変わった行に元の値を取り消し線で、消したカードに印を出す', () => {
    const [first] = workflowNow().nodes;
    if (first === undefined) throw new Error('ノードが無い');
    useGraphStore.setState({
      workflow: {
        ...workflowNow(),
        nodes: workflowNow().nodes.map((node) =>
          node.id === first.id ? { ...node, widgets_values: ['元の文'] } : node,
        ),
      },
    });
    renderBoth();
    act(propose);
    const old = screen.getByText('元の文');
    expect(old.tagName).toBe('DEL');
    expect(old.className).toContain('line-through');
    expect(screen.getByDisplayValue('新しい文')).toBeDefined();
    expect(screen.getByText('削除')).toBeDefined();
    expect(screen.getByText('追加 0・変更 1・削除 1', { selector: 'span' })).toBeDefined();
  });

  it('カードの許可は止めた囲みの中でも押せ、そのノードだけを反映する', () => {
    renderBoth();
    act(propose);
    fireEvent.click(screen.getByRole('button', { name: '#1 の変更を許可' }));
    expect(workflowNow().nodes.map((node) => node.widgets_values)).toEqual([['新しい文'], ['']]);
    expect(screen.queryByRole('button', { name: '#1 の変更を許可' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('button', { name: '#2 の変更を許可' }), { key: 'Enter' });
    expect(workflowNow().nodes).toHaveLength(1);
    expect(screen.queryByRole('region', { name: '変更案' })).toBeNull();
  });

  it('変更案がある間は欄を止め、破棄すると元のまま直せる', () => {
    renderBoth();
    act(propose);
    const lock = document.querySelector('fieldset');
    expect(lock?.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '破棄' }));
    expect(lock?.disabled).toBe(false);
    expect(workflowNow().nodes).toHaveLength(2);
  });

  it('確定するとワークフローに反映し、帯を消す', () => {
    renderBoth();
    act(propose);
    fireEvent.click(screen.getByRole('button', { name: '確定' }));
    expect(workflowNow().nodes.map((node) => node.widgets_values)).toEqual([['新しい文']]);
    expect(screen.queryByRole('region', { name: '変更案' })).toBeNull();
    expect(useGraphStore.getState().undo()).toBe(true);
    expect(workflowNow().nodes).toHaveLength(2);
  });

  it('変更案を出しても、変わっていないカードは描き直さない', () => {
    useGraphStore.getState().addNode(NOTE);
    renderBoth();
    resetStats();
    act(() => {
      const base = workflowNow();
      const nodes = base.nodes.map((node, index) =>
        index === 0 ? { ...node, title: '変えた題' } : node,
      );
      useWorkflowProposalStore.getState().put(tabId(), {
        base,
        baseValues: new Map(),
        draft: createDraft({ ...base, nodes }, new Map()),
        newName: null,
      });
    });
    expect(statCount('render:NodeCard')).toBeLessThanOrEqual(1);
  });

  it('帯の出入りを繰り返しても、閉じた帯の要素が残らない', async () => {
    render(<ProposalBar />);
    const leak = leakWatch();
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      act(propose);
      leak.watch(screen.getByRole('region', { name: '変更案' }));
      act(() => useWorkflowProposalStore.getState().remove(tabId()));
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
