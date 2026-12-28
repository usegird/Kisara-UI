import { describe, expect, it } from 'vitest';

import {
  buildImageItems,
  filterImageItems,
  inputImageDefinition,
  inputImageOptions,
  isImageUpload,
  localImagesFirst,
  sortImageItems,
} from '@/graph/image-options';

import { definition, definitionMap, widget } from '../helpers/definitions';

describe('画像を読み込む選択肢か', () => {
  it('image_upload が有効なときだけ', () => {
    expect(isImageUpload({ image_upload: true })).toBe(true);
    expect(isImageUpload({ image_upload: false })).toBe(false);
    expect(isImageUpload({ video_upload: true })).toBe(false);
  });
});

describe('カードの並び', () => {
  it('文字列でない・空の選択肢は落とし、サブフォルダを除いた名前を出す', () => {
    const items = buildImageItems(['a.png', '', 3, 'sub\\b.jpg']);

    expect(items.map((item) => item.value)).toEqual(['a.png', 'sub\\b.jpg']);
    expect(items[1]?.path).toBe('sub/b.jpg');
    expect(items[1]?.label).toBe('b.jpg');
  });

  it('名前の順に並べ、向きを変えられる', () => {
    const items = buildImageItems(['b.png', 'a.png', 'c.png']);

    expect(sortImageItems(items, true).map((item) => item.value)).toEqual([
      'a.png',
      'b.png',
      'c.png',
    ]);
    expect(sortImageItems(items, false)[0]?.value).toBe('c.png');
  });

  it('サブフォルダを含む名前の部分一致で絞り、前方一致を先に出す', () => {
    const items = buildImageItems(['x-cat.png', 'cat.png', 'pets/dog.png']);

    expect(filterImageItems(items, 'cat').map((item) => item.value)).toEqual([
      'cat.png',
      'x-cat.png',
    ]);
    expect(filterImageItems(items, 'pets').map((item) => item.value)).toEqual(['pets/dog.png']);
    expect(filterImageItems(items, '')).toHaveLength(3);
  });
});

describe('ブラウザの画像と接続先の画像', () => {
  it('ブラウザの画像を先に置き、それぞれの中の順は変えない', () => {
    const [a, b, c, d] = buildImageItems(['a.png', 'b.png', 'c.png', 'd.png']);
    if (!a || !b || !c || !d) throw new Error('画像が無い');
    const mixed = [{ ...a, remote: true }, d, { ...c, remote: true }, b];
    expect(localImagesFirst(mixed).map((item) => item.value)).toEqual([
      'd.png',
      'b.png',
      'a.png',
      'c.png',
    ]);
  });

  it('入力フォルダの一覧は、名前でなく image_upload と置き場で探す', () => {
    const output = widget('image', 'COMBO', { image_upload: true, image_folder: 'output' });
    const input = { ...widget('picture', 'COMBO', { image_upload: true }), options: ['a.png'] };
    const definitions = definitionMap(
      definition('FromOutput', [output]),
      definition('AnyLoader', [widget('steps', 'INT'), input]),
    );
    const found = inputImageDefinition(definitions);
    expect(found?.name).toBe('AnyLoader');
    expect(found === null ? null : inputImageOptions(found)).toEqual(['a.png']);
    expect(inputImageDefinition(definitionMap(definition('FromOutput', [output])))).toBeNull();
  });
});
