import { describe, expect, it } from 'vitest';

import { imageFileValue } from '@/graph/image-options';
import { imageTargetsOf } from '@/graph/image-targets';
import type { NodeRow } from '@/graph/rows';

import { nodeRow, nodeView } from '../helpers/views';

const ACTIVE = { id: 't1', name: 'A', appInputOnly: false };

function imageRow(overrides: Partial<NodeRow> = {}): NodeRow {
  return nodeRow({
    name: 'image',
    widgetName: 'image',
    type: 'COMBO',
    imageUpload: true,
    target: { kind: 'node', nodeId: 1, classType: 'LoadImage' },
    ...overrides,
  });
}

describe('画像を渡せる欄', () => {
  it('カードの並び順に、画像を読み込む値の欄だけを拾う', () => {
    const views = [
      nodeView({ id: 1, rows: [imageRow(), nodeRow({ name: 'upload', widgetName: 'upload' })] }),
      nodeView({ id: 2, rows: [imageRow({ name: 'mask', widgetName: 'mask' })] }),
    ];
    expect(imageTargetsOf(views, ACTIVE).map((target) => target.key)).toEqual([
      't1:1:image',
      't1:2:mask',
    ]);
  });

  it('選んでいないタブはアプリ入力にした欄だけを拾う', () => {
    const views = [
      nodeView({
        id: 1,
        rows: [imageRow(), imageRow({ name: 'b', widgetName: 'b', appInput: true })],
      }),
    ];
    const other = { id: 't2', name: 'B', appInputOnly: true };
    expect(imageTargetsOf(views, other).map((target) => target.key)).toEqual(['t2:1:b']);
  });

  it('線を受けている欄・書き込み先の無い欄・画像でない欄は外す', () => {
    const source: NodeRow['source'] = {
      linkId: 9,
      nodeId: 5,
      slot: 0,
      type: 'IMAGE',
      label: '#5',
      values: [],
      muted: false,
      sourceIndex: '5',
    };
    const views = [
      nodeView({
        id: 1,
        rows: [
          imageRow({ source }),
          imageRow({ target: null }),
          imageRow({ imageUpload: false }),
          imageRow({ kind: 'link' }),
        ],
      }),
    ];
    expect(imageTargetsOf(views, ACTIVE)).toEqual([]);
  });

  it('渡す値は置き場の印を付けた名前（入力フォルダは印なし）', () => {
    expect(imageFileValue({ filename: 'a.png', subfolder: '', type: 'output' })).toBe(
      'a.png [output]',
    );
    expect(imageFileValue({ filename: 'b.png', subfolder: 'sub', type: 'temp' })).toBe(
      'sub/b.png [temp]',
    );
    expect(imageFileValue({ filename: 'c.png', subfolder: '', type: 'input' })).toBe('c.png');
  });
});
