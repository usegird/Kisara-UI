// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Workflow } from '@/graph/types';
import { createDraft } from '@/graph/workflow-edit/edit-apply';
import { resetStats, statCount } from '@/lib/perf-stats';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

import { renderChainCanvas, settleMeasuring, setupFlowCanvas } from '../helpers/flow-canvas';

const CHAIN = 3;

setupFlowCanvas();

async function renderWithAppInput(): Promise<void> {
  useWorkflowProposalStore.setState({ proposals: {}, decisions: {} });
  useAppValuesStore.getState().clear();
  renderChainCanvas(CHAIN);
  act(() => useGraphStore.getState().toggleAppInput(1, 'value'));
  await settleMeasuring();
}

function tooltips(): string[] {
  return [...document.querySelectorAll('[title]')]
    .map((element) => element.getAttribute('title') ?? '')
    .filter((title) => title.startsWith('1 Step / out'));
}

describe('チップと変数ボックスに出すアプリ入力の値', () => {
  it('入れた値で出し、消すとカードの値に戻る', async () => {
    await renderWithAppInput();
    expect(tooltips()).toEqual(['1 Step / out\nvalue: 0', '1 Step / out\nvalue: 0']);

    act(() => useAppValuesStore.getState().setValue('1', 'value', 7));
    expect(tooltips()).toEqual(['1 Step / out\nvalue: 7', '1 Step / out\nvalue: 7']);

    act(() => useAppValuesStore.getState().setValue('1', 'value', ''));
    expect(tooltips()).toEqual(['1 Step / out\nvalue: 0', '1 Step / out\nvalue: 0']);
  });

  it('入れた値の載らないカードは描き直さない', async () => {
    await renderWithAppInput();
    act(() => useGraphStore.getState().toggleAppInput(CHAIN, 'value'));
    await settleMeasuring();
    resetStats();

    act(() => useAppValuesStore.getState().setValue(String(CHAIN), 'value', 7));
    expect(statCount('render:NodeCard')).toBe(1);
  });

  it('変更案を出している間は変更案の値で出す', async () => {
    await renderWithAppInput();
    act(() => useAppValuesStore.getState().setValue('1', 'value', 7));
    const base = useGraphStore.getState().workflow as Workflow;
    act(() =>
      useWorkflowProposalStore.getState().put(useTabsStore.getState().activeId, {
        base,
        baseValues: new Map(),
        draft: createDraft(base, new Map([['1', { value: 9 }]])),
        newName: null,
      }),
    );
    expect(new Set(tooltips())).toEqual(new Set(['1 Step / out\nvalue: 9']));
  });
});
