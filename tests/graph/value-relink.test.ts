import { describe, expect, it } from 'vitest';

import { withAppliedTypes } from '@/graph/frontend-nodes/value-relink';
import { addLink, removeLink } from '@/graph/links';
import { nodeOutputs, type Workflow } from '@/graph/types';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const definitions = definitionMap(
  definition('Encode', [widget('text', 'STRING'), widget('steps', 'INT'), widget('mode', 'COMBO')]),
);

const linked: Workflow = {
  nodes: [
    node(1, 'PrimitiveNode', {
      inputs: [],
      outputs: [{ name: 'STRING', type: 'STRING', links: [10], widget: { name: 'text' } }],
      widgets_values: ['a cat'],
    }),
    node(2, 'Encode', {
      inputs: [
        { name: 'text', type: 'STRING', link: 10, widget: { name: 'text' } },
        { name: 'steps', type: 'INT', link: null, widget: { name: 'steps' } },
        { name: 'mode', type: 'COMBO', link: null, widget: { name: 'mode' } },
      ],
      outputs: [],
      widgets_values: ['own', 20, 'fast'],
    }),
  ],
  links: [[10, 1, 0, 2, 0, 'STRING']],
};

const unlinked = withAppliedTypes(linked, removeLink(linked, 10), definitions);

function relink(targetSlot: number): Workflow {
  const next = addLink(unlinked, { originId: 1, originSlot: 0, targetId: 2, targetSlot });
  return withAppliedTypes(unlinked, next, definitions);
}

function stateOf(workflow: Workflow): unknown[] {
  const primitive = workflow.nodes[0]!;
  const output = nodeOutputs(primitive)[0];
  return [output?.type, output?.name, output?.widget, primitive.widgets_values];
}

describe('最初の繋ぎ先が変わったとき', () => {
  it('最後の線を外すと、出力は何にでも繋がる形に戻り、値は残る', () => {
    expect(stateOf(unlinked)).toEqual(['*', 'connect to widget input', undefined, ['a cat']]);
  });

  it('同じ型の欄へ繋ぎ直すと、残した値を使う', () => {
    expect(stateOf(relink(0))).toEqual(['STRING', 'STRING', { name: 'text' }, ['a cat']]);
  });

  it('値の合わない欄へ繋ぐと、繋ぎ先の値を引き継ぐ', () => {
    expect(stateOf(relink(1))).toEqual(['INT', 'INT', { name: 'steps' }, [20, 'fixed']]);
  });

  it('選択肢の欄は、残した値を使わずに繋ぎ先の値を引き継ぐ', () => {
    expect(stateOf(relink(2))).toEqual(['COMBO', 'COMBO', { name: 'mode' }, ['fast', 'fixed', '']]);
  });

  it('繋ぎ先の変わらない編集では、読み込んだノードを書き換えない', () => {
    const [primitive, encode] = linked.nodes;
    const moved = {
      ...linked,
      nodes: [{ ...primitive!, pos: [9, 9] as [number, number] }, encode!],
    };

    expect(withAppliedTypes(linked, moved, definitions)).toBe(moved);
  });
});
