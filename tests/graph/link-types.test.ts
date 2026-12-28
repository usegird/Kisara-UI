import { describe, expect, it } from 'vitest';

import { canConnect } from '@/graph/link-types';
import { typesMatch } from '@/graph/slot-types';
import { toApiPrompt } from '@/graph/to-api-prompt';
import type { Workflow } from '@/graph/types';

import { definition, definitionMap, socket, widget } from '../helpers/definitions';
import { node } from '../helpers/workflow';

describe('型が合うか', () => {
  it.each([
    ['IMAGE', 'IMAGE', true],
    ['image', 'IMAGE', true],
    ['*', 'INT', true],
    ['INT', '', true],
    ['MESH,FILE_3D', 'FILE_3D', true],
    ['INT', 'FLOAT,INT', true],
    ['STRING', 'INT', false],
    ['MESH,FILE_3D', 'IMAGE', false],
  ])('出力 %s → 入力 %s は %s', (output, input, expected) => {
    expect(typesMatch(output, input)).toBe(expected);
  });
});

const primitiveToBoth: Workflow = {
  nodes: [
    node(1, 'PrimitiveNode', {
      inputs: [],
      outputs: [{ name: 'connect to widget input', type: '*', links: [10, 11] }],
      widgets_values: ['a cat'],
    }),
    node(2, 'Encode', {
      inputs: [
        { name: 'text', type: 'STRING', link: 10, widget: { name: 'text' } },
        { name: 'steps', type: 'INT', link: 11, widget: { name: 'steps' } },
      ],
      outputs: [],
      widgets_values: ['own text', 20],
    }),
  ],
  links: [
    [10, 1, 0, 2, 0, 'STRING'],
    [11, 1, 0, 2, 1, 'INT'],
  ],
};

describe('値の書き写しのノード', () => {
  const origin = { nodeId: 1, slot: 0 };

  it('2 本目からは、最初の繋ぎ先の型と合う入力にだけ張れる', () => {
    expect(canConnect(primitiveToBoth, origin, { nodeId: 2, slot: 0 })).toBe(true);
    expect(canConnect(primitiveToBoth, origin, { nodeId: 2, slot: 1 })).toBe(false);
  });

  it('繋ぎ先が無ければ、値の欄ならどの型にも張れ、値の欄でない口には張れない', () => {
    const workflow: Workflow = {
      nodes: [
        node(1, 'PrimitiveNode', { inputs: [], outputs: [{ name: '', type: '*', links: [] }] }),
        node(2, 'Sink', {
          inputs: [
            { name: 'steps', type: 'INT', link: null },
            { name: 'image', type: 'IMAGE', link: null },
            { name: 'any', type: '*', link: null },
          ],
        }),
      ],
      links: [],
    };

    const accepted = [0, 1, 2].map((slot) => canConnect(workflow, origin, { nodeId: 2, slot }));
    expect(accepted).toEqual([true, false, false]);
    expect(canConnect(workflow, origin, { nodeId: 2, slot: -1, widgetType: 'COMBO' })).toBe(true);
  });
});

describe('既にある型の合わない線', () => {
  it('書き写しの値は合う入力にだけ入れ、合わない入力は自分の値で送って注意に出す', () => {
    const definitions = definitionMap(
      definition('Encode', [widget('text', 'STRING'), widget('steps', 'INT')], {
        outputNode: true,
      }),
    );

    const { prompt, diagnostics } = toApiPrompt(primitiveToBoth, definitions);

    expect(prompt['2']?.inputs).toEqual({ text: 'a cat', steps: 20 });
    expect(diagnostics.map((item) => [item.code, item.nodeId])).toEqual([
      ['link-type-mismatch', '2'],
    ]);
  });

  it('ノードの出力から来る線は、そのまま送って注意に出す', () => {
    const definitions = definitionMap(
      definition('Src', [], { outputs: [{ name: 'IMAGE', type: 'IMAGE' }] }),
      definition('Sink', [socket('mask', 'MASK')], { outputNode: true }),
    );
    const workflow: Workflow = {
      nodes: [
        node(1, 'Src', { inputs: [], outputs: [{ name: 'IMAGE', type: 'IMAGE', links: [10] }] }),
        node(2, 'Sink', { inputs: [{ name: 'mask', type: 'MASK', link: 10 }], outputs: [] }),
      ],
      links: [[10, 1, 0, 2, 0, 'IMAGE']],
    };

    const { prompt, diagnostics } = toApiPrompt(workflow, definitions);

    expect(prompt['2']?.inputs).toEqual({ mask: ['1', 0] });
    expect(diagnostics.map((item) => item.code)).toEqual(['link-type-mismatch']);
  });
});
