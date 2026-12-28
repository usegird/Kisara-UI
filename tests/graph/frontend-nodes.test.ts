import { describe, expect, it } from 'vitest';

import {
  definitionOf,
  frontendKindOf,
  isCardNode,
  isFrontendNode,
  passesThrough,
  unknownKindOf,
} from '@/graph/frontend-nodes/frontend-nodes';
import { writeWidgetValue } from '@/graph/widgets';

import { bareNode } from '../helpers/workflow';

describe('フロントエンド専用ノードの定義', () => {
  it('メモは定義が無くても本文 1 つの定義を引け、本文を書き込める', () => {
    const definition = definitionOf(new Map(), 'Note');
    if (!definition) throw new Error('定義が引けない');
    const note = { id: 1, type: 'Note', pos: [0, 0] as [number, number], widgets_values: ['a'] };

    expect(writeWidgetValue(note, definition, 'text', 'b')?.widgets_values).toEqual(['b']);
  });

  it('メモ以外の定義の無いノードは引けない', () => {
    expect(definitionOf(new Map(), 'Fast Groups Muter (rgthree)')).toBeUndefined();
  });
});

describe('画面専用のノードの扱いの表', () => {
  it('本体の 4 つを種類に分ける（注記は送らない・中継点は素通し・Primitive は値の書き写し）', () => {
    const types = ['Note', 'MarkdownNote', 'Reroute', 'PrimitiveNode'];
    expect(types.map(frontendKindOf)).toEqual(['omit', 'omit', 'pass-through', 'apply-value']);
    expect(types.map(isCardNode)).toEqual([true, true, false, true]);
  });

  it('表に無いノードは画面専用として扱わない（カードに出し、素通ししない）', () => {
    const type = 'Fast Groups Muter (rgthree)';
    expect([isFrontendNode(type), isCardNode(type), passesThrough(type)]).toEqual([
      false,
      true,
      false,
    ]);
  });
});

describe('定義の無いノードの見当', () => {
  it('旧グループノード・未導入のサーバーのノード・画面専用と推定するものを分ける', () => {
    const missing = bareNode({ type: 'FaceDetailer', properties: { 'Node name for S&R': 'x' } });
    expect([
      unknownKindOf(bareNode({ type: 'workflow>My group' })),
      unknownKindOf(missing),
      unknownKindOf(bareNode({ type: 'Fast Groups Muter (rgthree)', properties: {} })),
    ]).toEqual(['group-node', 'missing-server', 'presumed-frontend']);
  });
});
