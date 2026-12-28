import { describe, expect, it } from 'vitest';

import { toggleAppInput } from '@/graph/app-inputs';
import { createOutputValues } from '@/graph/output-values';
import { displayGraph } from '@/graph/subgraph-display';
import { setSubgraphOpen } from '@/graph/subgraph-level';
import type { Workflow } from '@/graph/types';
import { withEnteredValues } from '@/graph/widget-summary';

import { definition, definitionMap, socket, widget } from '../helpers/definitions';

const definitions = definitionMap(
  definition('CheckpointLoaderSimple', [widget('ckpt_name', 'COMBO')], {
    displayName: 'Load Checkpoint',
    outputs: [
      { name: 'MODEL', type: 'MODEL' },
      { name: 'CLIP', type: 'CLIP' },
    ],
  }),
  definition(
    'ModelSamplingDiscrete',
    [socket('model', 'MODEL'), widget('sampling', 'COMBO'), widget('zsnr', 'BOOLEAN')],
    { outputs: [{ name: 'MODEL', type: 'MODEL' }] },
  ),
  definition('RescaleCFG', [socket('model', 'MODEL'), widget('multiplier', 'FLOAT')], {
    outputs: [{ name: 'MODEL', type: 'MODEL' }],
  }),
);

const workflow = {
  nodes: [
    {
      id: 4,
      type: 'CheckpointLoaderSimple',
      pos: [0, 0] as [number, number],
      widgets_values: ['anime/stein.safetensors'],
      outputs: [
        { name: 'MODEL', type: 'MODEL', links: [1] },
        { name: 'CLIP', type: 'CLIP', links: null },
      ],
    },
    {
      id: 46,
      type: 'ModelSamplingDiscrete',
      pos: [100, 0] as [number, number],
      widgets_values: ['v_prediction', true],
      inputs: [{ name: 'model', type: 'MODEL', link: 1 }],
      outputs: [{ name: 'MODEL', type: 'MODEL', links: [2] }],
    },
    {
      id: 47,
      type: 'RescaleCFG',
      pos: [200, 0] as [number, number],
      widgets_values: [0.6],
      inputs: [{ name: 'model', type: 'MODEL', link: 2 }],
      outputs: [{ name: 'MODEL', type: 'MODEL', links: null }],
    },
  ],
  links: [
    [1, 4, 0, 46, 0, 'MODEL'] as [number, number, number, number, number, string],
    [2, 46, 0, 47, 0, 'MODEL'] as [number, number, number, number, number, string],
  ],
};

describe('出力に流れる値', () => {
  const resolve = createOutputValues(workflow, definitions);
  const value = (nodeId: number, slot: number) => resolve(nodeId, slot).map((part) => part.text);
  const labels = (nodeId: number, slot: number) => resolve(nodeId, slot).map((part) => part.label);

  it('自分の設定値だけのノードはそのまま', () => {
    expect(value(4, 0)).toEqual(['anime/stein.safetensors']);
  });

  it('素通し系は上流の値を前に置く', () => {
    expect(value(46, 0)).toEqual(['anime/stein.safetensors', 'v_prediction', 'ON']);
  });

  it('連なっていても辿る', () => {
    expect(value(47, 0)).toEqual(['anime/stein.safetensors', 'v_prediction', 'ON', '0.6']);
  });

  it('型が合う入力だけを辿る（CLIP 出力に MODEL は混ぜない）', () => {
    expect(value(4, 1)).toEqual(['anime/stein.safetensors']);
  });

  it('数値・真偽にはパラメータ名を付けた行も持つ', () => {
    expect(labels(47, 0)).toEqual([
      'anime/stein.safetensors',
      'v_prediction',
      'zsnr: ON',
      'multiplier: 0.6',
    ]);
  });

  it('循環していても止まる', () => {
    const looped = {
      nodes: [
        {
          id: 1,
          type: 'RescaleCFG',
          pos: [0, 0] as [number, number],
          widgets_values: [0.5],
          inputs: [{ name: 'model', type: 'MODEL', link: 9 }],
          outputs: [{ name: 'MODEL', type: 'MODEL', links: [9] }],
        },
      ],
      links: [[9, 1, 0, 1, 0, 'MODEL'] as [number, number, number, number, number, string]],
    };

    expect(createOutputValues(looped, definitions)(1, 0).map((part) => part.text)).toEqual(['0.5']);
  });

  it('バイパス中のノードの値は「使われない」印が付く', () => {
    const bypassed = {
      ...workflow,
      nodes: workflow.nodes.map((node) => (node.id === 46 ? { ...node, mode: 4 } : node)),
    };
    const parts = createOutputValues(bypassed, definitions)(47, 0);

    expect(parts.map((part) => [part.text, part.bypassed])).toEqual([
      ['anime/stein.safetensors', false],
      ['v_prediction', true],
      ['ON', true],
      ['0.6', false],
    ]);
  });
});

describe('アプリ入力にしている値', () => {
  const refsOf = (target: Workflow, nodeId: number) =>
    createOutputValues(target, definitions)(nodeId, 0).map(({ app }) =>
      app ? `${app.promptNodeId}/${app.widgetName}` : null,
    );

  const subgraphId = 'sg';
  const instanceOf = (values: readonly unknown[]): Workflow => ({
    nodes: [
      {
        id: 9,
        type: subgraphId,
        pos: [0, 0],
        widgets_values: [...values],
        outputs: [{ name: 'MODEL', type: 'MODEL', links: null }],
      },
    ],
    links: [],
    definitions: {
      subgraphs: [
        {
          id: subgraphId,
          name: 'S',
          inputs: [{ id: 'a', name: 'm', type: 'FLOAT', linkIds: [1] }],
          nodes: [
            {
              id: 5,
              type: 'RescaleCFG',
              pos: [0, 0],
              widgets_values: [0.6],
              inputs: [
                { name: 'multiplier', type: 'FLOAT', widget: { name: 'multiplier' }, link: 1 },
              ],
            },
          ],
          links: [
            { id: 1, origin_id: -10, origin_slot: 0, target_id: 5, target_slot: 0, type: 'FLOAT' },
          ],
        },
      ],
    },
  });

  it('下流の目安でも、アプリ入力の値だけに引き先が付く', () => {
    const target = toggleAppInput(workflow, 46, 'sampling');

    expect(refsOf(target, 47)).toEqual([null, '46/sampling', null, null]);
  });

  it('入れた値に差し替え、数値の名前とバイパスの印は保つ。未入力はカードの値のまま', () => {
    const target = toggleAppInput(workflow, 47, 'multiplier');
    const parts = createOutputValues(target, definitions)(47, 0);
    const last = (value: unknown) =>
      withEnteredValues(parts, [undefined, undefined, undefined, value]).at(-1);

    expect(last(0.9)).toMatchObject({ text: '0.9', label: 'multiplier: 0.9', bypassed: false });
    expect(last(undefined)?.text).toBe('0.6');
  });

  it('カードの値が空でも入れた値を出し、どちらも空なら出さない', () => {
    const empty = {
      ...workflow,
      nodes: workflow.nodes.map((node) =>
        node.id === 4 ? { ...node, widgets_values: [''] } : node,
      ),
    };
    const parts = createOutputValues(toggleAppInput(empty, 4, 'ckpt_name'), definitions)(4, 0);

    expect(withEnteredValues(parts, ['a.safetensors']).map((part) => part.text)).toEqual([
      'a.safetensors',
    ]);
    expect(withEnteredValues(parts, [undefined])).toEqual([]);
  });

  it('subgraph の入口は、閉じていても開いていても左の列の欄と同じ鍵で引く', () => {
    const closed = toggleAppInput(instanceOf([0.7]), 9, 'm');
    const opened = displayGraph(setSubgraphOpen(closed, 9, true)).workflow;
    const inner = displayGraph(setSubgraphOpen(toggleAppInput(instanceOf([]), 9, 'm'), 9, true));

    expect(refsOf(closed, 9)).toEqual(['9/m']);
    expect(refsOf(opened, 9)).toEqual(['9/m']);
    expect(refsOf(inner.workflow, 9)).toEqual(['9:5/m']);
  });
});
