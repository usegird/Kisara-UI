import { describe, expect, it } from 'vitest';

import { applyAppValues, placeAppValues, promptNodeIdFor } from '@/graph/app-input-values';
import { toggleAppInput } from '@/graph/app-inputs';
import { buildNodeViews } from '@/graph/rows';
import { toApiPrompt } from '@/graph/to-api-prompt';
import type { SubgraphDefinition, Workflow, WorkflowNode } from '@/graph/types';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { bareNode } from '../helpers/workflow';

const DEFINITIONS = definitionMap(
  definition('Gen', [widget('size', 'INT'), widget('count', 'INT')], { outputNode: true }),
  definition('Num', [widget('value', 'INT')], { outputs: [{ name: 'INT', type: 'INT' }] }),
);

const SUBGRAPH: SubgraphDefinition = {
  id: 'sg',
  name: 'S',
  inputs: [
    { id: 'a', name: 'size', type: 'INT', linkIds: [1, 3] },
    { id: 'b', name: 'amount', type: 'INT', linkIds: [2] },
  ],
  nodes: [
    bareNode({
      id: 5,
      type: 'Gen',
      widgets_values: [3, 4],
      inputs: [
        { name: 'size', type: 'INT', widget: { name: 'size' }, link: 1 },
        { name: 'count', type: 'INT', widget: { name: 'count' }, link: 2 },
      ],
    }),
    bareNode({
      id: 6,
      type: 'Gen',
      widgets_values: [5, 6],
      inputs: [{ name: 'size', type: 'INT', widget: { name: 'size' }, link: 3 }],
    }),
  ],
  links: [
    { id: 1, origin_id: -10, origin_slot: 0, target_id: 5, target_slot: 0, type: 'INT' },
    { id: 2, origin_id: -10, origin_slot: 1, target_id: 5, target_slot: 1, type: 'INT' },
    { id: 3, origin_id: -10, origin_slot: 0, target_id: 6, target_slot: 0, type: 'INT' },
  ],
};

function workflowOf(instances: readonly Partial<WorkflowNode>[], rest?: Partial<Workflow>) {
  const base: Workflow = {
    nodes: instances.map((instance) => bareNode({ id: 9, type: 'sg', ...instance })),
    links: [],
    definitions: { subgraphs: [SUBGRAPH] },
    ...rest,
  };
  return toggleAppInput(toggleAppInput(base, 9, 'size'), 9, 'amount');
}

function entered(workflow: Workflow, input: string, value: unknown) {
  const views = buildNodeViews(workflow, DEFINITIONS, { showUnlinkedNodes: true });
  const row = views.find((view) => view.id === 9)?.rows.find((entry) => entry.name === input);
  if (row === undefined) throw new Error('行が無い');
  return new Map([[promptNodeIdFor(9, row), { [row.widgetName]: value }]]);
}

function inputsOf(workflow: Workflow, values: ReadonlyMap<string, Record<string, unknown>>) {
  const placed = placeAppValues(workflow, values, DEFINITIONS);
  const prompt = applyAppValues(toApiPrompt(placed.workflow, DEFINITIONS).prompt, placed.values);
  return Object.fromEntries(Object.entries(prompt).map(([id, node]) => [id, node.inputs]));
}

describe('subgraph の入口のアプリ入力の値', () => {
  it('外側の欄の値の代わりに、入口の繋がる中の入力すべてへ届く。元のワークフローは変えない', () => {
    const workflow = workflowOf([{ widgets_values: [7, 8] }]);

    const inputs = inputsOf(workflow, entered(workflow, 'size', 42));
    expect(inputs['9:5']).toEqual({ size: 42, count: 8 });
    expect(inputs['9:6']).toEqual({ size: 42, count: 6 });
    expect(workflow.nodes[0]?.widgets_values).toEqual([7, 8]);
  });

  it('同じ定義のほかのインスタンスには届かない', () => {
    const workflow = workflowOf([{ widgets_values: [7, 8] }, { id: 10, widgets_values: [1, 2] }]);

    const inputs = inputsOf(workflow, entered(workflow, 'size', 42));
    expect(inputs['9:5']).toMatchObject({ size: 42 });
    expect(inputs['10:5']).toEqual({ size: 1, count: 2 });
  });

  it('値が中のノードにある形では、入口と名前の違う中の入力へ届く', () => {
    const workflow = workflowOf([{ widgets_values: [] }]);

    expect(inputsOf(workflow, entered(workflow, 'amount', 42))['9:5']).toEqual({
      size: 3,
      count: 42,
    });
  });

  it('線を受けている入口は線が勝つ', () => {
    const workflow = workflowOf(
      [
        {
          widgets_values: [7, 8],
          inputs: [{ name: 'size', type: 'INT', widget: { name: 'size' }, link: 4 }],
        },
        {
          id: 2,
          type: 'Num',
          widgets_values: [1],
          outputs: [{ name: 'INT', type: 'INT', links: [4] }],
        },
      ],
      { links: [[4, 2, 0, 9, 0, 'INT']] },
    );

    expect(inputsOf(workflow, new Map([['9', { size: 42 }]]))['9:5']).toEqual({
      size: ['2', 0],
      count: 8,
    });
  });

  it('左の列に出ていない、前の形の鍵の値は使わない', () => {
    const workflow = workflowOf([{ widgets_values: [7, 8] }]);

    expect(inputsOf(workflow, new Map([['9:5', { size: 42 }]]))['9:5']).toEqual({
      size: 7,
      count: 8,
    });
  });
});
