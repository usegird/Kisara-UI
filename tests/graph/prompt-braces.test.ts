import { describe, expect, it } from 'vitest';

import { braceSpansOf } from '@/graph/prompt-braces';

function shapeOf(text: string): [number, number | null, number][] {
  return braceSpansOf(text).map((span) => [span.open, span.close, span.depth]);
}

describe('braceSpansOf', () => {
  it('対になった括弧の位置を `{` の順に返し、内側ほど段が深い', () => {
    expect(shapeOf('{a {b} {c}}')).toEqual([
      [0, 10, 0],
      [3, 5, 1],
      [7, 9, 1],
    ]);
  });

  it('対は内側から取り、閉じていない `{` は末尾まで続く範囲にして外側に数える', () => {
    expect(shapeOf('{a {b} {c')).toEqual([
      [0, null, 0],
      [3, 5, 1],
      [7, null, 1],
    ]);
  });

  it('閉じ過ぎた `}`・`\\` で外した括弧は数えない', () => {
    expect(shapeOf('a} {b}')).toEqual([[3, 5, 0]]);
    expect(shapeOf('\\{a} \\\\{b}')).toEqual([[7, 9, 0]]);
  });

  it('`|` は直接囲む範囲にだけ数え、外の `|`・外した `\\|` は数えない', () => {
    const spans = braceSpansOf('x|{a|{b|c}|d\\|e}');
    expect(spans.map((span) => span.pipes)).toEqual([[4, 10], [7]]);
  });

  it('渡した位置の `{` は閉じていない範囲にし、`}` は外側の `{` と組む', () => {
    expect(braceSpansOf('{a|{b}', new Set([3])).map((span) => [span.open, span.close])).toEqual([
      [0, 5],
      [3, null],
    ]);
  });
});
