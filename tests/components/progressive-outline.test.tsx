// @vitest-environment jsdom
import type { DragStartEvent } from '@dnd-kit/core';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { OutlineEntry } from '@/components/comfy/flow/card-outline';
import {
  DrawContext,
  useProgressiveDraw,
  useProgressiveOutline,
  type ProgressiveDraw,
} from '@/components/comfy/flow/use-progressive-outline';
import type { NodeId } from '@/graph/types';
import { useTabsStore } from '@/store/use-tabs-store';

import { nodeView } from '../helpers/views';

const FRAME_MS = 16;
const MAX_FRAMES = 200;

const card = (id: number): OutlineEntry => ({ kind: 'card', id });
const group = (key: string, entries: OutlineEntry[]): OutlineEntry => ({
  kind: 'group',
  label: { key, title: key },
  entries,
});

function cardIds(outline: readonly OutlineEntry[]): number[] {
  return outline.flatMap((entry) => (entry.kind === 'card' ? [entry.id] : cardIds(entry.entries)));
}

function longOutline(count: number): OutlineEntry[] {
  const ids = Array.from({ length: count }, (_, index) => index + 1);
  const inner = group('inner', ids.slice(5, 8).map(card));
  const outer = group('outer', [
    ...ids.slice(2, 5).map(card),
    inner,
    ...ids.slice(8, 10).map(card),
  ]);
  return [card(1), card(2), outer, ...ids.slice(10).map(card)];
}

function viewsOf(count: number): ReturnType<typeof nodeView>[] {
  return Array.from({ length: count }, (_, index) => nodeView({ id: index + 1 }));
}

function renderDrawing(count: number) {
  const outline = longOutline(count);
  const views = viewsOf(count);
  const reveal = vi.fn<(id: NodeId) => void>();
  const dragStart = vi.fn<(event: DragStartEvent) => void>();
  const latest: { drawing: ProgressiveDraw | null } = { drawing: null };
  function Canvas({ children }: { readonly children: React.ReactNode }): React.ReactElement {
    const drawing = useProgressiveDraw(views, reveal, dragStart);
    latest.drawing = drawing;
    return <DrawContext value={drawing.source}>{children}</DrawContext>;
  }
  const list = renderHook(({ entries }) => useProgressiveOutline(entries, true), {
    initialProps: { entries: outline },
    wrapper: Canvas,
  });
  const current = (): ProgressiveDraw => {
    if (latest.drawing === null) throw new Error('描いていない');
    return latest.drawing;
  };
  return { outline, reveal, dragStart, current, list };
}

function nextFrame(): void {
  act(() => {
    vi.advanceTimersByTime(FRAME_MS);
  });
  act(() => {
    vi.advanceTimersByTime(1);
  });
}

function runToEnd(read: () => readonly OutlineEntry[], outline: readonly OutlineEntry[]): number[] {
  const counts = [cardIds(read()).length];
  while (read() !== outline && counts.length < MAX_FRAMES) {
    nextFrame();
    counts.push(cardIds(read()).length);
  }
  return counts;
}

beforeEach(() => {
  vi.useFakeTimers();
  useTabsStore.setState({ activeId: 'tab-1' });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('カードの列を上から順に描く', () => {
  it('最初は先頭の数枚だけを描き、入れ子のグループは中を途中まで描く', () => {
    const { list } = renderDrawing(200);

    expect(cardIds(list.result.current)).toEqual([1, 2, 3, 4, 5, 6]);
    const outer = list.result.current[2];
    expect(outer).toMatchObject({ kind: 'group', label: { key: 'outer' } });
    expect(outer?.kind === 'group' ? outer.entries.at(-1) : null).toMatchObject({
      kind: 'group',
      entries: [card(6)],
    });
  });

  it('描いたあとに描いた枚数の半分ずつ足し、全部描いたら元の並びを返して予約を止める', () => {
    const { outline, list, current } = renderDrawing(2000);
    expect(current().partial).toBe(true);

    const counts = runToEnd(() => list.result.current, outline);
    const steps = [...new Set(counts)];

    expect(list.result.current).toBe(outline);
    expect(current().partial).toBe(false);
    expect(steps.slice(0, 4)).toEqual([6, 10, 15, 23]);
    expect(steps.length).toBeLessThan(20);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('少ない枚数なら分けずに最初から全部描く', () => {
    const { outline, list, current } = renderDrawing(24);

    expect(list.result.current).toBe(outline);
    expect(current().partial).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('一度に描いた少ない列に足して 24 枚を超えても、先頭から描き直さない', () => {
    const { outline, list } = renderDrawing(24);
    expect(list.result.current).toBe(outline);

    const grown = [...outline, card(25)];
    list.rerender({ entries: grown });
    expect(list.result.current).toBe(grown);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('全部描いたあとに足したカードは待たせずに描く', () => {
    const { outline, list } = renderDrawing(200);
    runToEnd(() => list.result.current, outline);

    const grown = [...outline, card(201)];
    list.rerender({ entries: grown });
    expect(list.result.current).toBe(grown);
  });

  it('描いている途中でタブが変わると、新しいタブは先頭の数枚から数え直す', () => {
    const { list } = renderDrawing(2000);
    nextFrame();
    nextFrame();
    expect(cardIds(list.result.current).length).toBeGreaterThan(6);

    act(() => useTabsStore.setState({ activeId: 'tab-2' }));
    expect(cardIds(list.result.current)).toHaveLength(6);
    nextFrame();
    expect(cardIds(list.result.current)).toHaveLength(10);
  });

  it('描き終えたタブへ戻ったときも、先頭の数枚から描き直す', () => {
    const { outline, list } = renderDrawing(200);
    runToEnd(() => list.result.current, outline);

    act(() => useTabsStore.setState({ activeId: 'tab-2' }));
    act(() => useTabsStore.setState({ activeId: 'tab-1' }));
    expect(cardIds(list.result.current)).toHaveLength(6);
  });

  it('描いている途中で外れたら、予約を残さない', () => {
    const { list } = renderDrawing(2000);
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    list.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('描いていないカードへ送るときは、全部描いて測ったあとに送る', () => {
    const { outline, list, reveal, current } = renderDrawing(2000);

    act(() => current().revealCard(1500));
    expect(list.result.current).toBe(outline);
    expect(reveal).not.toHaveBeenCalled();
    nextFrame();
    expect(reveal).toHaveBeenCalledWith(1500);
  });

  it('掴んだら残りのカードも描いてから、受け取った手続きへ渡す', () => {
    const { outline, list, dragStart, current } = renderDrawing(2000);
    const event = { active: { id: 1 } } as unknown as DragStartEvent;

    act(() => current().onDragStart(event));
    expect(list.result.current).toBe(outline);
    expect(dragStart).toHaveBeenCalledWith(event);
  });

  it('切らない階層（グループやサブグラフの中の列）は元の並びをそのまま返す', () => {
    const outline = longOutline(40);
    const { result } = renderHook(() => useProgressiveOutline(outline, false));

    expect(result.current).toBe(outline);
    expect(vi.getTimerCount()).toBe(0);
  });
});
