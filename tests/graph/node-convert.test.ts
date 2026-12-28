import { describe, expect, it } from 'vitest';

import { linkIndex } from '@/graph/link-read';
import { conversionOf, convertNodeIn } from '@/graph/node-convert/node-convert';
import type { NodeId, Workflow } from '@/graph/types';

import { definition, definitionMap, socket, widget } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const definitions = definitionMap(
  definition('PrimitiveInt', [widget('value', 'INT', { control_after_generate: 'fixed' })], {
    outputs: [{ name: 'INT', type: 'INT' }],
  }),
  definition(
    'LoraLoader',
    [
      socket('model', 'MODEL'),
      socket('clip', 'CLIP'),
      widget('lora_name', 'COMBO'),
      widget('strength_model', 'FLOAT'),
      widget('strength_clip', 'FLOAT'),
    ],
    {
      outputs: [
        { name: 'MODEL', type: 'MODEL' },
        { name: 'CLIP', type: 'CLIP' },
      ],
    },
  ),
  definition(
    'LoraLoaderModelOnly',
    [socket('model', 'MODEL'), widget('lora_name', 'COMBO'), widget('strength_model', 'FLOAT')],
    { outputs: [{ name: 'MODEL', type: 'MODEL' }] },
  ),
);

function edges(workflow: Workflow): string[] {
  return [...linkIndex(workflow.links).values()]
    .map((link) => `${link.originId}.${link.originSlot}>${link.targetId}.${link.targetSlot}`)
    .toSorted();
}

const ids = (workflow: Workflow): NodeId[] => workflow.nodes.map((item) => item.id);

describe('SetNode / GetNode', () => {
  const setGet = (setName: string, extraSet = false): Workflow => ({
    nodes: [
      node(1, 'Src', {
        inputs: [],
        outputs: [{ name: 'VAE', type: 'VAE', links: [10] }],
      }),
      node(2, 'SetNode', {
        inputs: [{ name: 'VAE', type: 'VAE', link: 10 }],
        outputs: [{ name: 'VAE', type: 'VAE', links: null }],
        widgets_values: [setName],
      }),
      node(3, 'GetNode', {
        inputs: [],
        outputs: [{ name: 'VAE', type: 'VAE', links: [11, 12] }],
        widgets_values: ['vae'],
      }),
      node(4, 'Sink', { inputs: [{ name: 'vae', type: 'VAE', link: 11 }], outputs: [] }),
      node(5, 'Sink', { inputs: [{ name: 'vae', type: 'VAE', link: 12 }], outputs: [] }),
      ...(extraSet ? [node(6, 'SetNode', { widgets_values: ['vae'] })] : []),
    ],
    links: [
      [10, 1, 0, 2, 0, 'VAE'],
      [11, 3, 0, 4, 0, 'VAE'],
      [12, 3, 0, 5, 0, 'VAE'],
    ],
  });

  it('Get から出る線を Set の上流へ付け替え、その名前の Set と Get を外す', () => {
    const workflow = setGet('vae');
    expect(conversionOf(workflow, 3, definitions)).toEqual({ targets: [], nodeIds: [2, 3] });

    const converted = convertNodeIn(workflow, 3, definitions);
    expect(ids(converted)).toEqual([1, 4, 5]);
    expect(edges(converted)).toEqual(['1.0>4.0', '1.0>5.0']);
  });

  it('同じ名前の Set が無い・2 つ以上あるなら変換を出さない', () => {
    expect(conversionOf(setGet('other'), 3, definitions)).toBeNull();
    expect(conversionOf(setGet('vae', true), 3, definitions)).toBeNull();
  });
});

describe('Seed (rgthree)', () => {
  const seeded = (seed: unknown): Workflow => ({
    nodes: [
      node(1, 'Seed (rgthree)', {
        title: 'シード',
        inputs: [],
        outputs: [{ name: 'SEED', type: 'INT', links: [10] }],
        widgets_values: [seed, '', '', ''],
      }),
      node(2, 'Sink', { inputs: [{ name: 'seed', type: 'INT', link: 10 }], outputs: [] }),
    ],
    links: [[10, 1, 0, 2, 0, 'INT']],
  });

  it('同じ id・位置の PrimitiveInt にし、値とコメントと出力の線を保つ', () => {
    const converted = convertNodeIn(seeded(42), 1, definitions);
    const primitive = converted.nodes[0];
    expect([primitive?.type, primitive?.title, primitive?.widgets_values]).toEqual([
      'PrimitiveInt',
      'シード',
      [42, 'fixed'],
    ]);
    expect(edges(converted)).toEqual(['1.0>2.0']);
  });

  it('-1（毎回ランダム）は値 0・制御 randomize にする', () => {
    const converted = convertNodeIn(seeded(-1), 1, definitions);
    expect(converted.nodes[0]?.widgets_values).toEqual([0, 'randomize']);
  });

  it('ほかの負の値や数でない値、変換先が無いときは変換を出さない', () => {
    expect(conversionOf(seeded(-2), 1, definitions)).toBeNull();
    expect(conversionOf(seeded('x'), 1, definitions)).toBeNull();
    expect(conversionOf(seeded(42), 1, definitionMap())).toBeNull();
  });
});

describe('Power Lora Loader (rgthree)', () => {
  const rows = [
    {},
    { type: 'PowerLoraLoaderHeaderWidget' },
    { on: true, lora: 'a.safetensors', strength: 0.5, strengthTwo: null },
    { on: false, lora: 'b.safetensors', strength: 1, strengthTwo: 0.25 },
    {},
    '',
  ];
  const loader = (clipLinked: boolean, values: unknown[] = rows): Workflow => ({
    nodes: [
      node(1, 'Model', {
        inputs: [],
        outputs: [
          { name: 'MODEL', type: 'MODEL', links: [10] },
          { name: 'CLIP', type: 'CLIP', links: clipLinked ? [11] : [] },
        ],
      }),
      node(2, 'Power Lora Loader (rgthree)', {
        inputs: [
          { name: 'model', type: 'MODEL', link: 10 },
          { name: 'clip', type: 'CLIP', link: clipLinked ? 11 : null },
        ],
        outputs: [
          { name: 'MODEL', type: 'MODEL', links: [12] },
          { name: 'CLIP', type: 'CLIP', links: null },
        ],
        widgets_values: values,
      }),
      node(3, 'Sampler', { inputs: [{ name: 'model', type: 'MODEL', link: 12 }], outputs: [] }),
    ],
    links: [
      [10, 1, 0, 2, 0, 'MODEL'],
      ...(clipLinked ? [[11, 1, 1, 2, 1, 'CLIP'] as const] : []),
      [12, 2, 0, 3, 0, 'MODEL'],
    ] as Workflow['links'],
  });

  it('行ごとの LoraLoader を直列に置き、オフの行はバイパスにして、下流を最後に繋ぐ', () => {
    const converted = convertNodeIn(loader(true), 2, definitions);
    const loras = converted.nodes.filter((item) => item.type === 'LoraLoader');
    expect(loras.map((item) => [item.widgets_values, item.mode ?? 0])).toEqual([
      [['a.safetensors', 0.5, 0.5], 0],
      [['b.safetensors', 1, 0.25], 4],
    ]);
    const [first, second] = loras.map((item) => item.id);
    expect(edges(converted)).toEqual(
      [
        `1.0>${first}.0`,
        `1.1>${first}.1`,
        `${first}.0>${second}.0`,
        `${first}.1>${second}.1`,
        `${second}.0>3.0`,
      ].toSorted(),
    );
  });

  it('clip が繋がっていなければ LoraLoaderModelOnly にする', () => {
    expect(conversionOf(loader(false), 2, definitions)?.targets).toEqual(['LoraLoaderModelOnly']);
  });

  it('LoRA の行が無ければ、上流を下流へ直につなぐ', () => {
    const converted = convertNodeIn(loader(true, [{}, '']), 2, definitions);
    expect(edges(converted)).toEqual(['1.0>3.0']);
  });

  it('行の強さが読めなければ変換を出さない', () => {
    const broken = [{ on: true, lora: 'a.safetensors', strength: 'x' }];
    expect(conversionOf(loader(true, broken), 2, definitions)).toBeNull();
  });
});
