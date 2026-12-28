import { describe, expect, it } from 'vitest';

import { parseOutputOwners, parseOutputTexts } from '@/comfy/output-texts';

describe('出力の文字の読み', () => {
  it('text の文字を拾い、入れ子の並びは平らにし、文字でないものは外す', () => {
    const texts = parseOutputTexts({
      outputs: { '7': { text: ['a', ['b', 3], null] }, '8': { text: 'c' } },
    });

    expect(texts).toEqual([
      { nodeId: '7', texts: ['a', 'b'] },
      { nodeId: '8', texts: ['c'] },
    ]);
  });

  it('文字を返さないノードは外し、ノード id の数の順に並べる', () => {
    const texts = parseOutputTexts({
      outputs: {
        '10': { text: ['x'] },
        '9': { text: ['y'] },
        '3': { images: [{ filename: 'a.png' }] },
        '4': { text: [] },
      },
    });

    expect(texts.map((text) => text.nodeId)).toEqual(['9', '10']);
  });

  it('読めない形なら空', () => {
    expect(parseOutputTexts(null)).toEqual([]);
    expect(parseOutputTexts({ outputs: [] })).toEqual([]);
  });
});

describe('出したファイルの読み', () => {
  it('ノードごとにファイルを拾い、ファイルの無いノードは外して、ノード id の数の順に並べる', () => {
    const file = (filename: string) => ({ filename, subfolder: '', type: 'output' });
    const owners = parseOutputOwners({
      outputs: {
        '10': { images: [file('b.png')] },
        '9': { images: [file('a.png')] },
        '5': { text: ['x'] },
      },
    });

    expect(owners.map((owner) => owner.nodeId)).toEqual(['9', '10']);
    expect(owners[0]?.files.map((item) => item.filename)).toEqual(['a.png']);
    expect(parseOutputOwners(null)).toEqual([]);
  });
});
