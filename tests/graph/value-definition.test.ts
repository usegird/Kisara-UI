import { describe, expect, it } from 'vitest';

import { nodeDefinitionOf } from '@/graph/frontend-nodes/value-definition';
import { linkIndex } from '@/graph/link-read';
import { advanceSeeds } from '@/graph/seed-control';
import { toApiPrompt } from '@/graph/to-api-prompt';
import type { Workflow } from '@/graph/types';
import { resolveWidgetValues } from '@/graph/widgets';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const definitions = definitionMap(
  definition(
    'Encode',
    [widget('text', 'STRING', { multiline: true }), widget('steps', 'INT', { min: 1 })],
    { outputNode: true },
  ),
);

function primitiveTo(widgetName: 'text' | 'steps', values: unknown[]): Workflow {
  const slot = widgetName === 'text' ? 0 : 1;
  return {
    nodes: [
      node(1, 'PrimitiveNode', {
        inputs: [],
        outputs: [{ name: 'connect to widget input', type: '*', links: [10] }],
        widgets_values: values,
      }),
      node(2, 'Encode', {
        inputs: [
          { name: 'text', type: 'STRING', link: slot === 0 ? 10 : null, widget: { name: 'text' } },
          { name: 'steps', type: 'INT', link: slot === 1 ? 10 : null, widget: { name: 'steps' } },
        ],
        outputs: [],
        widgets_values: ['own text', 20],
      }),
    ],
    links: [[10, 1, 0, 2, slot, widgetName === 'text' ? 'STRING' : 'INT']],
  };
}

function definitionIn(workflow: Workflow) {
  const level = { nodes: workflow.nodes, links: linkIndex(workflow.links) };
  return nodeDefinitionOf(definitions, level, workflow.nodes[0]!);
}

describe('PrimitiveNode の定義', () => {
  it('繋ぎ先の入力の型と設定を借り、値の欄 1 つにする', () => {
    const borrowed = definitionIn(primitiveTo('text', ['a cat']));

    expect(borrowed?.inputs.map((input) => [input.name, input.type])).toEqual([
      ['value', 'STRING'],
    ]);
    expect(borrowed?.inputs[0]?.config.multiline).toBe(true);
  });

  it('数の欄には実行後の値の変え方の欄が付き、本体の値の並びがそのまま読める', () => {
    const workflow = primitiveTo('steps', [30, 'increment']);
    const borrowed = definitionIn(workflow);
    if (!borrowed) throw new Error('定義が借りられない');

    const values = resolveWidgetValues(workflow.nodes[0]!, borrowed);
    expect(values.ok).toBe(true);
    expect(values.ok ? values.byInput.get('value') : null).toBe(30);
  });

  it('どこにも繋がっていなければ定義は無い', () => {
    const workflow = primitiveTo('text', ['x']);
    const lonely = { ...workflow, links: [] };

    expect(definitionIn(lonely)).toBeUndefined();
  });

  it('繋ぎ先の定義が同じ間は、同じ定義を返す（行を描き直さない）', () => {
    const workflow = primitiveTo('text', ['x']);

    expect(definitionIn(workflow)).toBe(definitionIn(workflow));
  });
});

describe('PrimitiveNode の実行', () => {
  it('値を繋ぎ先の入力へ入れ、PrimitiveNode 自体は送らない', () => {
    const { prompt, diagnostics } = toApiPrompt(primitiveTo('text', ['a cat']), definitions);

    expect(Object.keys(prompt)).toEqual(['2']);
    expect(prompt['2']?.inputs).toEqual({ text: 'a cat', steps: 20 });
    expect(diagnostics).toEqual([]);
  });

  it('ミュートしていても値は入れる（本体は送る前に書き写す）', () => {
    const workflow = primitiveTo('steps', [30, 'fixed']);
    workflow.nodes[0]!.mode = 2;

    expect(toApiPrompt(workflow, definitions).prompt['2']?.inputs.steps).toBe(30);
  });
});

describe('PrimitiveNode の実行後の値', () => {
  it('変え方に従って値を進める', () => {
    const next = advanceSeeds(primitiveTo('steps', [30, 'increment']), definitions);

    expect(next.nodes[0]?.widgets_values).toEqual([31, 'increment']);
  });

  it('変え方が fixed なら同じ物を返す', () => {
    const workflow = primitiveTo('steps', [30, 'fixed']);

    expect(advanceSeeds(workflow, definitions)).toBe(workflow);
  });
});
