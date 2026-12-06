import { describe, expect, it } from 'vitest';

import { withAutogrowSlots } from '@/graph/autogrow';
import { createNode } from '@/graph/create-node';
import { linkIndex } from '@/graph/link-read';
import { addLink, removeLink } from '@/graph/links';
import { buildNodeDefinitions } from '@/graph/node-definition';
import { toApiPrompt } from '@/graph/to-api-prompt';
import { nodeInputs, type NodeId, type Workflow } from '@/graph/types';

import { batchImagesRaw, stringFormatRaw } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const withTail = {
  ...batchImagesRaw(),
  input: {
    required: {
      ...(batchImagesRaw().input as { required: Record<string, unknown> }).required,
      mask: ['MASK', {}],
    },
  },
  input_order: { required: ['images', 'mask'] },
};

const definitions = buildNodeDefinitions({
  BatchImagesNode: batchImagesRaw(),
  StringFormat: stringFormatRaw(),
  WithTail: withTail,
  Src: { input: {}, output: ['IMAGE'] },
  Preview: { input: { required: { images: ['IMAGE', {}] } }, output: [], output_node: true },
});

function workflowWith(type: string): Workflow {
  const definition = definitions.get(type);
  if (!definition) throw new Error('定義が読めない');
  const sources = [1, 2, 3, 4].map((id) => node(id, 'Src', { inputs: [] }));
  return withAutogrowSlots(
    { nodes: [...sources, createNode(definition, 10)], links: [] },
    definitions,
  );
}

function names(workflow: Workflow): string[] {
  return nodeInputs(workflow.nodes.find((entry) => entry.id === 10)).map((input) => input.name);
}

function connect(workflow: Workflow, from: NodeId, slot: number): Workflow {
  const linked = addLink(workflow, {
    originId: from,
    originSlot: 0,
    targetId: 10,
    targetSlot: slot,
  });
  return withAutogrowSlots(linked, definitions);
}

function disconnect(workflow: Workflow, from: NodeId): Workflow {
  const link = [...linkIndex(workflow.links).values()].find((entry) => entry.originId === from);
  return withAutogrowSlots(removeLink(workflow, link?.id ?? -1), definitions);
}

describe('定義の読み取り', () => {
  it('組の形（入力・接頭辞・必須の数・上限）を持ち、口の型は組の先頭の入力の型', () => {
    const images = definitions.get('BatchImagesNode')?.inputs[0];
    expect(images).toMatchObject({ name: 'images', type: 'IMAGE', isWidget: false });
    expect(images?.autogrow).toMatchObject({ prefix: 'image', min: 1, max: 50 });
    expect(definitions.get('StringFormat')?.inputs[0]?.autogrow?.max).toBe(3);
  });
});

describe('口の組', () => {
  it('新しく置くと min + 1 組の口になり、最後の組に繋ぐと 1 組足す', () => {
    const placed = workflowWith('BatchImagesNode');
    expect(names(placed)).toEqual(['images.image0', 'images.image1']);
    expect(names(connect(placed, 1, 1))).toEqual([
      'images.image0',
      'images.image1',
      'images.image2',
    ]);
  });

  it('外すと後ろの空いた組を 1 組だけ残し、途中の線は前へ詰めない', () => {
    const three = connect(connect(connect(workflowWith('BatchImagesNode'), 1, 0), 2, 1), 3, 2);
    expect(names(three)).toHaveLength(4);
    const middle = disconnect(three, 2);
    expect(names(middle)).toHaveLength(4);
    const last = disconnect(middle, 3);
    expect(names(last)).toEqual(['images.image0', 'images.image1']);
  });

  it('組の名前の一覧があれば、その名前で増やし、一覧の数で止める', () => {
    const placed = workflowWith('StringFormat');
    expect(names(placed)).toEqual(['values.a']);
    const full = connect(connect(connect(placed, 1, 0), 2, 1), 3, 2);
    expect(names(full)).toEqual(['values.a', 'values.b', 'values.c']);
  });

  it('組が増えると、後ろの口へ来ている線の番号を付け替える', () => {
    const placed = workflowWith('WithTail');
    expect(names(placed)).toEqual(['images.image0', 'images.image1', 'mask']);
    const masked = connect(placed, 4, 2);
    const grown = connect(masked, 1, 1);
    const toMask = [...linkIndex(grown.links).values()].find((link) => link.originId === 4);
    expect(names(grown)[toMask?.targetSlot ?? -1]).toBe('mask');
  });

  it('何も変わらなければ同じ物を返す', () => {
    const placed = workflowWith('BatchImagesNode');
    expect(withAutogrowSlots(placed, definitions)).toBe(placed);
  });
});

describe('送る中身', () => {
  it('組の口を名前のまま送り、必須の組が繋がっていなければ未接続と知らせる', () => {
    const preview = node(20, 'Preview', {
      inputs: [{ name: 'images', type: 'IMAGE', link: null }],
      outputs: [],
    });
    const codesOf10 = (result: ReturnType<typeof toApiPrompt>): string[] =>
      result.diagnostics.flatMap((entry) => (entry.nodeId === '10' ? [entry.code] : []));
    const placed = workflowWith('BatchImagesNode');
    const withPreview = addLink(
      { ...placed, nodes: [...placed.nodes, preview] },
      { originId: 10, originSlot: 0, targetId: 20, targetSlot: 0 },
    );
    const empty = toApiPrompt(withPreview, definitions);
    expect(codesOf10(empty)).toEqual(['missing-input']);

    const linked = toApiPrompt(connect(withPreview, 1, 0), definitions);
    expect(codesOf10(linked)).toEqual([]);
    expect(Object.keys(linked.prompt['10']?.inputs ?? {})).toEqual(['images.image0']);
  });
});
