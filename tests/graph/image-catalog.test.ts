import { describe, expect, it } from 'vitest';

import {
  catalogItems,
  catalogKeyOf,
  mergeCatalogs,
  withGone,
  withInputs,
  withModifiedAt,
  withoutSession,
  withRuns,
  withUpload,
  type ImageCatalog,
} from '@/graph/image-catalog';
import { inImageDirectory, sortImageItems } from '@/graph/image-options';

import { outputFile } from '../helpers/queue';

const EMPTY: ImageCatalog = new Map();

function values(catalog: ImageCatalog): string[] {
  return catalogItems(catalog).map((item) => item.value);
}

describe('input', () => {
  it('選択肢どおりに入れ替え、無くなった input を消し、取った日時は残す', () => {
    const first = withInputs(EMPTY, ['a.png', 'sub/b.png']).catalog;
    const dated = withModifiedAt(
      first,
      catalogKeyOf({ type: 'input', subfolder: '', filename: 'a.png' }),
      9,
    );
    const next = withInputs(dated.catalog, ['a.png']);
    expect(values(next.catalog)).toEqual(['a.png']);
    expect(next.removed).toEqual([
      catalogKeyOf({ type: 'input', subfolder: 'sub', filename: 'b.png' }),
    ]);
    expect(catalogItems(next.catalog)[0]?.modifiedAt).toBe(9);
  });
});

describe('実行の結果', () => {
  it('output と temp の画像を足し、動画と input は足さない。ディレクトリは置き場とサブフォルダ', () => {
    const catalog = withRuns(EMPTY, [
      {
        outputs: [
          outputFile('a.png', 'output'),
          { filename: 'b.png', subfolder: 'k', type: 'temp' },
          outputFile('c.mp4', 'output'),
        ],
        finishedAt: 5,
      },
    ]).catalog;
    expect(catalogItems(catalog).map((item) => [item.value, item.directory])).toEqual([
      ['a.png [output]', 'output'],
      ['k/b.png [temp]', 'temp/k'],
    ]);
  });

  it('消した印の付いた画像は、印より後に終わった実行の結果からだけ足し直す', () => {
    const file = outputFile('a.png', 'temp');
    const added = withRuns(EMPTY, [{ outputs: [file], finishedAt: 5 }]).catalog;
    const gone = withGone(added, catalogKeyOf(file)).catalog;
    expect(values(gone)).toEqual([]);
    expect(values(withRuns(gone, [{ outputs: [file], finishedAt: 5 }]).catalog)).toEqual([]);
    expect(values(withRuns(gone, [{ outputs: [file], finishedAt: 12 }]).catalog)).toEqual([
      'a.png [temp]',
    ]);
  });

  it('記録を消したら、そのセッションの実行の結果だけを外す（容量の上限は持たない）', () => {
    const runs = [
      { outputs: [outputFile('a.png', 'output')], finishedAt: 1, session: 's1' },
      { outputs: [outputFile('b.png', 'output')], finishedAt: 2, session: 's2' },
    ];
    const catalog = withInputs(withRuns(EMPTY, runs).catalog, ['x.png']).catalog;
    expect(values(withoutSession(catalog, 's1').catalog)).toEqual(['b.png [output]', 'x.png']);
  });

  it('接続先のリストに重ねるとき、新しい日時と消えた印を取り、この画面で外したものは消す', () => {
    const file = outputFile('a.png', 'temp');
    const key = catalogKeyOf(file);
    const stored = withRuns(EMPTY, [{ outputs: [file], finishedAt: 5 }]).catalog;
    const gone = withGone(stored, key).catalog;
    expect(values(mergeCatalogs(gone, stored, new Set()))).toEqual([]);
    const later = withRuns(EMPTY, [{ outputs: [file], finishedAt: 9 }]).catalog;
    expect(values(mergeCatalogs(gone, later, new Set()))).toEqual(['a.png [temp]']);
    expect(values(mergeCatalogs(later, later, new Set([key])))).toEqual([]);
  });

  it('上げた画像は上げた時刻を日時にする', () => {
    const catalog = withUpload(EMPTY, 'kisara/u.png [temp]', 7).catalog;
    expect(catalogItems(catalog)[0]).toMatchObject({ directory: 'temp/kisara', modifiedAt: 7 });
  });
});

describe('並びと絞り込み', () => {
  it('更新日時の並びは日時の分かるものを先に、分からないものを後ろに名前順で並べる', () => {
    const items = catalogItems(
      withInputs(
        withRuns(EMPTY, [{ outputs: [outputFile('o.png', 'output')], finishedAt: 5 }]).catalog,
        ['b.png', 'a.png'],
      ).catalog,
    );
    expect(sortImageItems(items, false, 'modified').map((item) => item.label)).toEqual([
      'o.png',
      'a.png',
      'b.png',
    ]);
  });

  it('ディレクトリはその下（入れ子を含む）だけに絞る', () => {
    const items = catalogItems(withInputs(EMPTY, ['a.png', 'sub/b.png', 'sub2/c.png']).catalog);
    expect(inImageDirectory(items, 'input/sub').map((item) => item.label)).toEqual(['b.png']);
    expect(inImageDirectory(items, 'input')).toHaveLength(3);
    expect(inImageDirectory(items, '')).toHaveLength(3);
  });
});
