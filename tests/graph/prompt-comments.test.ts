import { describe, expect, it } from 'vitest';

import { commentRangesOf, toBlankedComments } from '@/graph/prompt-comments';

describe('commentRangesOf', () => {
  it('行の頭と行の途中の `#` から、改行の手前（無ければ末尾）までを返す', () => {
    expect(commentRangesOf('# a\nb, # c # d\ne')).toEqual([
      { start: 0, end: 3 },
      { start: 7, end: 14 },
    ]);
    expect(commentRangesOf('a #b')).toEqual([{ start: 2, end: 4 }]);
  });

  it('`\\#` は数えない', () => {
    expect(commentRangesOf('a \\# b')).toEqual([]);
  });
});

describe('toBlankedComments', () => {
  it('`#` の範囲だけを同じ数の空白にし、改行とほかの字は残す', () => {
    const text = '{a # }|\nb}';
    expect(toBlankedComments(text, commentRangesOf(text))).toBe('{a     \nb}');
  });
});
