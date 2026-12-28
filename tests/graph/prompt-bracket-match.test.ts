import { describe, expect, it } from 'vitest';

import { unmatchedBracketsOf } from '@/graph/prompt-bracket-match';

function afterEdit(before: string, after: string): number[] {
  const previous = { text: before, unmatched: unmatchedBracketsOf(before, null) };
  return unmatchedBracketsOf(after, previous);
}

describe('unmatchedBracketsOf', () => {
  it('手がかりが無ければ、種類ごとに内側から組んで残る開きと閉じを返す', () => {
    expect(unmatchedBracketsOf('(a [b] (c) [d {e', null)).toEqual([0, 11, 14]);
    expect(unmatchedBracketsOf('a) b] {c}} \\(d', null)).toEqual([1, 4, 9]);
  });

  it('中に `{` を足して閉じが足りなくなったら、足した `{` を選ぶ', () => {
    expect(afterEdit('{a|b}', '{a|{b}')).toEqual([3]);
  });

  it('前に選んだ物は、まだ選べるなら選んだままにする（末尾まで打っている途中）', () => {
    expect(afterEdit('{a|', '{a|{b}')).toEqual([0]);
  });

  it('`}` を消したら、それと組んでいた `{` を選ぶ', () => {
    expect(afterEdit('{a|{b}|c}', '{a|{b}|c')).toEqual([0]);
    expect(afterEdit('{a|{b}|c}', '{a|{b|c}')).toEqual([3]);
  });

  it('`{` を消したら、それと組んでいた `}` を選ぶ', () => {
    expect(afterEdit('{a|{b}|c}', '{a|b}|c}')).toEqual([4]);
    expect(afterEdit('(a (b) c)', 'a (b) c)')).toEqual([7]);
  });

  it('手がかりが無ければ、ほかの種類の対と食い違わない方を選ぶ', () => {
    expect(unmatchedBracketsOf('{a|(b {c) d}', null)).toEqual([6]);
  });

  it('中身がまるごと変わったら、前の結果を手がかりにしない', () => {
    expect(afterEdit('{a', 'x{b{c}')).toEqual([1]);
  });
});
