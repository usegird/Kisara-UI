// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BraceBars } from '@/components/comfy/flow/BraceBars';

const LINE = 16;
let rowOf: (element: HTMLElement) => number = () => 0;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return rowOf(this) * LINE;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(LINE);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function rowByText(element: HTMLElement): number {
  let row = 0;
  for (let node = element.previousSibling; node !== null; node = node.previousSibling) {
    row += (node.textContent ?? '').split('\n').length - 1;
  }
  return row;
}

function barsIn(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('span.absolute')];
}

describe('BraceBars', () => {
  it('見た目で 2 行以上にまたがる範囲に、`{` の行の上から `}` の行の下まで線を引く', () => {
    rowOf = (element) => (element.dataset.braceOpen === undefined ? 4 : 3);
    const { container } = render(
      <BraceBars text={'long line {a|\nb}'} fieldClassName="" appearance="box" />,
    );

    const [bar] = barsIn(container);
    expect(barsIn(container)).toHaveLength(1);
    expect(bar?.style.top).toBe(`${String(3 * LINE)}px`);
    expect(bar?.style.height).toBe(`${String(2 * LINE)}px`);
  });

  it('閉じていない `{` は、その行の上から中身の末尾の行の下まで引く', () => {
    rowOf = (element) => (element.dataset.braceEnd === undefined ? 1 : 4);
    const { container } = render(
      <BraceBars text={'a\n{b\nc\nd\ne'} fieldClassName="" appearance="box" />,
    );

    const bars = barsIn(container);
    expect(bars).toHaveLength(1);
    expect(bars[0]?.style.top).toBe(`${String(LINE)}px`);
    expect(bars[0]?.style.height).toBe(`${String(4 * LINE)}px`);
  });

  it('閉じていない `{` は字を赤くし、線は赤くしない。閉じた `{` は赤くしない', () => {
    rowOf = rowByText;
    const { container } = render(
      <BraceBars text={'{a\n{b}\nc'} fieldClassName="" appearance="box" />,
    );

    const red = [...container.querySelectorAll('[data-bracket-unmatched]')];
    expect(red.map((element) => element.getAttribute('data-brace-open'))).toEqual(['0']);
    expect(red[0]?.className).toBe('text-destructive');
    expect(barsIn(container)[0]?.className).not.toContain('destructive');
  });

  it('閉じていない `(`・`[` の字だけを赤くし、`#` の範囲の括弧は無いものとする', () => {
    const { container } = render(
      <BraceBars text={'(a) (b [c] [d # (e'} fieldClassName="" appearance="box" />,
    );

    const red = [...container.querySelectorAll('[data-bracket-unmatched]')];
    expect(red.map((element) => element.className)).toEqual([
      'text-destructive',
      'text-destructive',
    ]);
    expect(red.map((element) => element.textContent)).toEqual(['(', '[']);
  });

  it('閉じ過ぎた `}`・`)`・`]` も赤くする', () => {
    const { container } = render(
      <BraceBars text={'a} b) c] (d)'} fieldClassName="" appearance="box" />,
    );

    const red = [...container.querySelectorAll('[data-bracket-unmatched]')];
    expect(red.map((element) => element.textContent)).toEqual(['}', ')', ']']);
  });

  it('直前の中身を覚え、中に足した `{` を赤くする（外側の `{` は赤くしない）', () => {
    const { container, rerender } = render(
      <BraceBars text={'{a|b}'} fieldClassName="" appearance="box" />,
    );
    rerender(<BraceBars text={'{a|{b}'} fieldClassName="" appearance="box" />);

    const red = [...container.querySelectorAll('[data-bracket-unmatched]')];
    expect(red.map((element) => element.getAttribute('data-brace-open'))).toEqual(['3']);
  });

  it('括弧の無い行の `|` では、その行の真ん中で線を切る。括弧のある行の `|` では切らない', () => {
    rowOf = rowByText;
    const { container } = render(
      <BraceBars text={'{a|\nb|\nc}'} fieldClassName="" appearance="box" />,
    );

    const bars = barsIn(container);
    expect(bars).toHaveLength(2);
    const firstEnd = parseFloat(bars[0]?.style.top ?? '') + parseFloat(bars[0]?.style.height ?? '');
    expect(firstEnd).toBeLessThan(1.5 * LINE);
    expect(parseFloat(bars[1]?.style.top ?? '')).toBeGreaterThan(1.5 * LINE);
  });

  it('中身に改行の無い範囲には、折り返しで何行にまたがっても引かない', () => {
    rowOf = (element) => {
      if (element.dataset.braceOpen !== undefined) return 0;
      if (element.dataset.braceClose !== undefined) return 3;
      return element.textContent === '|' ? 1 : 0;
    };
    const { container } = render(
      <BraceBars text={'{a long tag|b|c}'} fieldClassName="" appearance="box" />,
    );

    expect(barsIn(container)).toHaveLength(0);
  });

  it('`}` と次の `{` が同じ行にあるときは、後の線を右へずらす', () => {
    rowOf = rowByText;
    const { container } = render(
      <BraceBars text={'{a\nb}{c\nd}'} fieldClassName="" appearance="box" />,
    );

    const lefts = barsIn(container).map((bar) => parseFloat(bar.style.left));
    expect(lefts).toHaveLength(2);
    expect(lefts[1]).toBeGreaterThan(lefts[0] ?? Infinity);
  });

  it('中身に改行の無い入れ子には引かず、入れ子は内側ほど右に並べる', () => {
    rowOf = rowByText;
    const { container } = render(
      <BraceBars text={'{a {b\nc} {d}}'} fieldClassName="" appearance="box" />,
    );

    const lefts = barsIn(container).map((bar) => parseFloat(bar.style.left));
    expect(lefts).toHaveLength(2);
    expect(lefts[1]).toBeGreaterThan(lefts[0] ?? Infinity);
  });

  it('`#` から改行までを、欄の地の色を透かした箱で包む（範囲の中の括弧は印にしない）', () => {
    const { container } = render(
      <BraceBars text={'a # {b\nc}'} fieldClassName="" appearance="underline" />,
    );

    const dim = container.querySelector<HTMLElement>('.bg-card\\/50');
    expect(dim?.textContent).toBe('# {b');
    expect(container.querySelector('[data-brace-open],[data-brace-close]')).toBeNull();
  });

  it('`#` の範囲の `}` と `|` は無いものとして対を取る', () => {
    rowOf = rowByText;
    const { container } = render(
      <BraceBars text={'{a\n# }|\nb|\nc}'} fieldClassName="" appearance="box" />,
    );

    const bars = barsIn(container);
    expect(bars).toHaveLength(2);
    expect(bars[0]?.style.top).toBe('0px');
    const end = parseFloat(bars[1]?.style.top ?? '') + parseFloat(bars[1]?.style.height ?? '');
    expect(end).toBe(4 * LINE);
    expect(parseFloat(bars[1]?.style.top ?? '')).toBeGreaterThan(2 * LINE);
  });
});
