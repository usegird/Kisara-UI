import { describe, expect, it } from 'vitest';

import {
  baselineOf,
  normalizeSemanticLimit,
  pickSemanticHits,
  SEMANTIC_LIMIT,
  semanticQuery,
  semanticTargets,
  similarity,
} from '@/chat/semantic';

import { chatMessage, loreEntry as entry } from '../helpers/llm';

const vector = (...values: number[]) => Float32Array.from(values);

describe('対象と比べる発言', () => {
  it('近似の印があり、有効・本文があり・常時でない項目の本文だけ。同じ id の出どころは最初だけ', () => {
    const entries = [
      entry({ semantic: true, secondaryKeys: ['x'], content: 'A.' }),
      entry({ content: 'Keys only.' }),
      entry({ semantic: true, enabled: false, content: 'Off.' }),
      entry({ semantic: true, constant: true, content: 'Always.' }),
      entry({ semantic: true, content: '  ' }),
    ];
    const targets = semanticTargets([
      { id: 'book', entries },
      { id: 'book', entries },
    ]);
    expect(targets).toEqual([{ sourceId: 'book', index: 0, text: 'A.' }]);
  });

  it('今の発言と、末尾 2 件をつないだ文（空の発言は数えない。打ちかけは最後の発言）', () => {
    const messages = [
      chatMessage('a', 'user', ['first']),
      chatMessage('b', 'assistant', ['second']),
      chatMessage('c', 'assistant', ['']),
      chatMessage('d', 'user', ['third']),
    ];
    expect(semanticQuery(messages)).toEqual({ latest: 'third', context: 'second\nthird' });
    expect(semanticQuery(messages, 'draft')).toEqual({ latest: 'draft', context: 'third\ndraft' });
    expect(semanticQuery([chatMessage('a', 'user', ['only'])])).toEqual({
      latest: 'only',
      context: '',
    });
  });
});

describe('点と当たり', () => {
  it('近さはベクトルの内積。ふだんの近さはありふれた発言との近さの平均', () => {
    expect(similarity(vector(0.6, 0.8), vector(1, 0))).toBeCloseTo(0.6);
    expect(baselineOf(vector(1, 0), [vector(0.5, 0), vector(0.1, 0)])).toBeCloseTo(0.3);
    expect(baselineOf(vector(1, 0), [])).toBe(0);
  });

  it('下限以上で、最高点から幅の中だけを当てる', () => {
    const hits = pickSemanticHits(
      [
        { sourceId: 'a', index: 0, score: 0.1 },
        { sourceId: 'a', index: 1, score: 0.085 },
        { sourceId: 'b', index: 0, score: 0.07 },
      ],
      0.04,
      SEMANTIC_LIMIT.initial,
    );
    expect([...(hits.get('a') ?? [])]).toEqual([0, 1]);
    expect(hits.has('b')).toBe(false);
  });

  it('最高点が下限に届かなければ何も当てない', () => {
    const low = [{ sourceId: 'a', index: 0, score: 0.03 }];
    expect(pickSemanticHits(low, 0.04, SEMANTIC_LIMIT.initial).size).toBe(0);
    expect(pickSemanticHits([], 0.04, SEMANTIC_LIMIT.initial).size).toBe(0);
  });

  it('当てる数は出どころをまたいで、渡した上限まで（点の高い順）', () => {
    const scores = Array.from({ length: 5 }, (_, index) => ({
      sourceId: `s${index}`,
      index: 0,
      score: 0.1 - index * 0.001,
    }));
    expect([...pickSemanticHits(scores, 0.04, 1).keys()]).toEqual(['s0']);
    expect([...pickSemanticHits(scores, 0.04, 3).keys()]).toEqual(['s0', 's1', 's2']);
    expect(pickSemanticHits(scores, 0.04, 30).size).toBe(5);
  });

  it('上限の保存値は 1〜30 の整数に収め、読めなければ既定の 3', () => {
    expect(normalizeSemanticLimit(5)).toBe(5);
    expect(normalizeSemanticLimit(0)).toBe(1);
    expect(normalizeSemanticLimit(99)).toBe(30);
    expect(normalizeSemanticLimit(4.4)).toBe(4);
    expect(normalizeSemanticLimit('x')).toBe(3);
  });
});
