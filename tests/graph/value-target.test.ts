import { describe, expect, it } from 'vitest';

import { withAppliedTypes } from '@/graph/frontend-nodes/value-relink';
import { addLink } from '@/graph/links';
import { buildNodeViews } from '@/graph/rows';
import { toApiPrompt } from '@/graph/to-api-prompt';
import type { SubgraphDefinition, Workflow, WorkflowNode } from '@/graph/types';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const definitions = definitionMap(
  definition('Encode', [widget('text', 'STRING', { multiline: true })], { outputNode: true }),
);

function subgraph(id: string, inner: string, field: string): SubgraphDefinition {
  const slot = { name: field, type: 'STRING', link: 5, widget: { name: field } };
  const values = inner === 'Encode' ? ['inner'] : [];
  return {
    id,
    name: id,
    inputNode: { id: -10 },
    outputNode: { id: -20 },
    inputs: [{ id: 'in', name: 'prompt', type: 'STRING', linkIds: [5] }],
    outputs: [],
    nodes: [node(7, inner, { inputs: [slot], outputs: [], widgets_values: values })],
    links: [
      { id: 5, origin_id: -10, origin_slot: 0, target_id: 7, target_slot: 0, type: 'STRING' },
    ],
  };
}

const subgraphs = [
  subgraph('single', 'Encode', 'text'),
  subgraph('nested', 'single', 'prompt'),
  subgraph('endless', 'endless', 'prompt'),
];

function workflowWith(type: string, linked: boolean, outer: unknown[] = []): Workflow {
  const link = linked ? 1 : null;
  const output = linked
    ? { name: 'STRING', type: 'STRING', links: [1] }
    : { name: 'connect to widget input', type: '*', links: [] };
  return {
    nodes: [
      node(1, 'PrimitiveNode', {
        inputs: [],
        outputs: [output],
        widgets_values: linked ? ['a cat'] : [],
      }),
      node(2, type, {
        inputs: [{ name: 'prompt', type: 'STRING', link, widget: { name: 'prompt' } }],
        outputs: [],
        widgets_values: outer,
      }),
    ],
    links: linked ? [[1, 1, 0, 2, 0, 'STRING']] : [],
    definitions: { subgraphs },
  };
}

function primitiveCard(workflow: Workflow) {
  return buildNodeViews(workflow, definitions, { showUnlinkedNodes: true })[0];
}

describe('subgraph の欄へ繋いだ PrimitiveNode', () => {
  it.each(['single', 'nested'])('%s: 中の欄の型と設定を借りて、編集できる行を出す', (type) => {
    const card = primitiveCard(workflowWith(type, true));
    const row = card?.rows[0];

    expect(card?.kind).toBe('node');
    expect([row?.kind, row?.value, row?.multiline]).toEqual(['widget', 'a cat', true]);
    expect(row?.target).toMatchObject({ borrowed: { classType: 'Encode', inputName: 'text' } });
  });

  it('値は中のノードの入力へ届く', () => {
    const { prompt } = toApiPrompt(workflowWith('single', true), definitions);

    expect(prompt['2:7']?.inputs).toEqual({ text: 'a cat' });
  });

  it('自分を含む subgraph でも止まり、定義の無いカードにする', () => {
    expect(primitiveCard(workflowWith('endless', true))?.kind).toBe('unknown');
  });

  it.each([
    ['外側の欄の値', ['outer'], 'outer'],
    ['外側に値が無ければ中のノードの値', [], 'inner'],
  ])('新しく繋ぐと、%s を引き継ぐ', (_, outer, expected) => {
    const before = workflowWith('single', false, outer);
    const after = addLink(before, { originId: 1, originSlot: 0, targetId: 2, targetSlot: 0 });
    const [primitive] = withAppliedTypes(before, after, definitions).nodes as [WorkflowNode];

    expect(primitive.widgets_values).toEqual([expected]);
  });
});
