import { describe, expect, it } from 'vitest';

import { applyAppValues, placeAppValues, promptNodeIdFor } from '@/graph/app-input-values';
import { toggleAppInput } from '@/graph/app-inputs';
import { buildNodeViews } from '@/graph/rows';
import { writeSubgraphWidget } from '@/graph/subgraph';
import { toApiPrompt } from '@/graph/to-api-prompt';
import type { SubgraphDefinition, Workflow, WorkflowNode } from '@/graph/types';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { bareNode } from '../helpers/workflow';

const GEN = definition('Gen', [widget('size', 'INT')], { outputNode: true });
const DEFINITIONS = definitionMap(GEN);

const INNER: SubgraphDefinition = {
  id: 'inner',
  name: 'I',
  inputs: [{ id: 'b', name: 'mid', type: 'INT', linkIds: [1] }],
  nodes: [
    bareNode({
      id: 5,
      type: 'Gen',
      widgets_values: [3],
      inputs: [{ name: 'size', type: 'INT', widget: { name: 'size' }, link: 1 }],
    }),
  ],
  links: [{ id: 1, origin_id: -10, origin_slot: 0, target_id: 5, target_slot: 0, type: 'INT' }],
};

function outerWith(nested: Partial<WorkflowNode>): SubgraphDefinition {
  return {
    id: 'outer',
    name: 'O',
    inputs: [{ id: 'a', name: 'far', type: 'INT', linkIds: [2] }],
    nodes: [
      bareNode({
        id: 20,
        type: 'inner',
        inputs: [{ name: 'mid', type: 'INT', widget: { name: 'mid' }, link: 2 }],
        ...nested,
      }),
    ],
    links: [{ id: 2, origin_id: -10, origin_slot: 0, target_id: 20, target_slot: 0, type: 'INT' }],
  };
}

function workflowOf(outer: Partial<WorkflowNode>, nested: Partial<WorkflowNode>): Workflow {
  return {
    nodes: [bareNode({ id: 9, type: 'outer', ...outer })],
    links: [],
    definitions: { subgraphs: [outerWith(nested), INNER] },
  };
}

function rowOf(workflow: Workflow, name: string) {
  const [view] = buildNodeViews(workflow, DEFINITIONS, { showUnlinkedNodes: true });
  const row = view?.rows.find((candidate) => candidate.name === name);
  if (row === undefined) throw new Error('行が無い');
  return row;
}

function sentSize(workflow: Workflow) {
  return toApiPrompt(workflow, DEFINITIONS).prompt['9:20:5']?.inputs.size;
}

function sentWithApp(workflow: Workflow, name: string) {
  const row = rowOf(workflow, name);
  const base = toggleAppInput(workflow, 9, row.widgetName);
  const entered = new Map([[promptNodeIdFor(9, row), { [row.widgetName]: 42 }]]);
  const placed = placeAppValues(base, entered, DEFINITIONS);
  const { prompt } = toApiPrompt(placed.workflow, DEFINITIONS);
  return applyAppValues(prompt, placed.values)['9:20:5']?.inputs.size;
}

const PROXIED = {
  outer: { widgets_values: [], properties: { proxyWidgets: [['20', 'mid']] } },
  nested: {
    widgets_values: [],
    properties: { proxyWidgets: [['5', 'size']] },
    inputs: [],
  },
};

describe('入れ子の subgraph の欄', () => {
  it('外のカードの値を、内側のインスタンスの値より優先して送る', () => {
    expect(sentSize(workflowOf({ widgets_values: [7] }, { widgets_values: [8] }))).toBe(7);
    expect(sentSize(workflowOf({ widgets_values: [7] }, { widgets_values: [] }))).toBe(7);
  });

  it('外の値が空なら、内側のインスタンスの値、それも空なら中のノードの値を送る', () => {
    expect(sentSize(workflowOf({ widgets_values: [] }, { widgets_values: [8] }))).toBe(8);
    expect(sentSize(workflowOf({ widgets_values: [] }, { widgets_values: [] }))).toBe(3);
  });

  it('外の値の型が合わなければ、中の値で代えずにノードを出さない', () => {
    const workflow = workflowOf({ widgets_values: ['x'] }, { widgets_values: [8] });

    expect(toApiPrompt(workflow, DEFINITIONS).prompt['9:20:5']).toBeUndefined();
  });

  it('行には送る値を出し、型と選択肢の引き先は値を受けるノードにする', () => {
    const held = rowOf(workflowOf({ widgets_values: [7] }, { widgets_values: [] }), 'far');
    expect([held.value, held.type, held.number === null]).toEqual([7, 'INT', false]);
    expect(held.target).toMatchObject({ kind: 'instance', innerClassType: 'Gen' });

    const between = rowOf(workflowOf({ widgets_values: [] }, { widgets_values: [8] }), 'far');
    expect([between.value, between.target]).toEqual([8, null]);
  });

  it('値が中のノードにある行は、そのノードへ書ける', () => {
    const workflow = workflowOf({ widgets_values: [] }, { widgets_values: [] });
    const { target, value } = rowOf(workflow, 'far');
    if (target?.kind !== 'subgraph') throw new Error('書き込み先が違う');

    expect(value).toBe(3);
    const ref = { ...target, innerDefinition: GEN, widgetName: target.widgetName ?? '' };
    const written = writeSubgraphWidget(workflow, ref, 12);
    expect(written && sentSize(written)).toBe(12);
  });
});

describe('入れ子の subgraph のアプリ入力', () => {
  it('値が外のカードにある形・中のノードにある形のどちらでも届く', () => {
    expect(sentWithApp(workflowOf({ widgets_values: [7] }, { widgets_values: [8] }), 'far')).toBe(
      42,
    );
    expect(sentWithApp(workflowOf({ widgets_values: [] }, { widgets_values: [] }), 'far')).toBe(42);
  });

  it('昇格の写しを持つ形でも届き、鍵はカードの直下のノードの id のまま', () => {
    const workflow = workflowOf(PROXIED.outer, PROXIED.nested);

    expect(promptNodeIdFor(9, rowOf(workflow, 'mid'))).toBe('9:20');
    expect(rowOf(workflow, 'mid').value).toBe(3);
    expect(sentWithApp(workflow, 'mid')).toBe(42);
  });

  it('自分を含む subgraph でも止まる', () => {
    const workflow = workflowOf({ widgets_values: [7] }, { type: 'outer', widgets_values: [] });

    expect(rowOf(workflow, 'far').value).toBe(7);
  });
});
