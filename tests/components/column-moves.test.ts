// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi, type Mock } from 'vitest';

import { cardAnchorKey, VIEWPORT_ANCHOR_KEY } from '@/components/comfy/flow/anchor-context';
import { useColumnMoves } from '@/components/comfy/flow/use-column-moves';

import { anchorRect, fixedAnchors } from '../helpers/anchors';

function scroller(
  top: number,
  overflowY: string,
): { readonly element: HTMLDivElement; readonly scrolled: Mock } {
  const element = document.createElement('div');
  const scrolled = vi.fn();
  element.style.overflowY = overflowY;
  element.scrollBy = scrolled;
  element.getBoundingClientRect = () => new DOMRect(0, top, 100, 100);
  return { element, scrolled };
}

const anchors = fixedAnchors(
  new Map([
    [VIEWPORT_ANCHOR_KEY, anchorRect(100, 900)],
    [cardAnchorKey(7), anchorRect(600, 700)],
  ]),
);

function revealIn(flow: HTMLDivElement, cards: HTMLDivElement): void {
  const columns = { flow, app: null, cards, variables: null };
  const { result } = renderHook(() =>
    useColumnMoves(anchors, { columnsNow: () => columns, startHold: () => undefined }),
  );
  result.current.revealCard(7);
}

describe('カードへ列を送る', () => {
  it('広い並びでは、カードの列をカードまで送る', () => {
    const flow = scroller(40, 'hidden');
    const cards = scroller(100, 'auto');
    revealIn(flow.element, cards.element);
    expect(cards.scrolled).toHaveBeenCalledWith({ top: 500, behavior: 'smooth' });
    expect(flow.scrolled).not.toHaveBeenCalled();
  });

  it('狭い並びでは、面を送り、面の上端からカードの列の上端までの今の距離を足す', () => {
    const flow = scroller(40, 'auto');
    const cards = scroller(-220, 'visible');
    revealIn(flow.element, cards.element);
    expect(flow.scrolled).toHaveBeenCalledWith({ top: 500 - 260, behavior: 'smooth' });
    expect(cards.scrolled).not.toHaveBeenCalled();
  });
});
