import {
  FRAME_BOTTOM,
  FRAME_TOP,
  same,
  type Context,
  type Item,
  type Span,
} from '@/graph/layout-items';
import { COLUMN_TOLERANCE } from '@/graph/layout-read';
import { positionOf, rectOf } from '@/graph/node-box';
import type { NodeId } from '@/graph/types';

export function sharedProducer(column: readonly Item[], context: Context): boolean {
  const own = new Set(column.flatMap((item) => item.ids));
  const sources = (item: Item): Set<NodeId> =>
    new Set(
      item.ids.flatMap((id) => [...(context.producers.get(id) ?? [])].filter((p) => !own.has(p))),
    );
  const [first, ...rest] = column.map(sources);
  return [...(first ?? [])].some((p) => rest.every((set) => set.has(p)));
}

function currentItemSpan(item: Item, context: Context): Span {
  const rects = item.ids.flatMap((id) => {
    const node = context.nodeOf.get(id);
    return node ? [rectOf(node, context.layout)] : [];
  });
  if (rects.length === 0) return { top: 0, bottom: 0 };
  const [above, below] = item.group !== null ? [FRAME_TOP, FRAME_BOTTOM] : [0, 0];
  return {
    top: Math.min(...rects.map((rect) => rect.top)) - above,
    bottom: Math.max(...rects.map((rect) => rect.bottom)) + below,
  };
}

export function restingSpan(item: Item, context: Context, skip: ReadonlySet<NodeId>): Span {
  const own = new Set(item.ids);
  const rank = (id: NodeId): number => context.order.get(id) ?? 0;
  const first = Math.min(...item.ids.map(rank));
  const sources = [...new Set(item.ids.flatMap((id) => [...(context.producers.get(id) ?? [])]))]
    .filter((id) => !own.has(id) && !skip.has(id))
    .sort((a, b) => rank(b) - rank(a));
  const source = sources.find((id) => rank(id) < first) ?? sources[0];
  const node = source === undefined ? undefined : context.nodeOf.get(source);
  if (!node) return currentItemSpan(item, context);

  const left = positionOf(node)[0];
  const column = sources.flatMap((id) => {
    const other = context.nodeOf.get(id);
    return other && Math.abs(positionOf(other)[0] - left) <= COLUMN_TOLERANCE
      ? [rectOf(other, context.layout)]
      : [];
  });
  return {
    top: Math.min(...column.map((rect) => rect.top)),
    bottom: Math.max(...column.map((rect) => rect.bottom)),
  };
}

export function sameSpan(a: Span | null, b: Span | null): boolean {
  return a !== null && b !== null && same(a.top, b.top) && same(a.bottom, b.bottom);
}

export function upperLeft(right: Span, left: Span): number {
  const taller = left.bottom - left.top > right.bottom - right.top;
  return taller ? right.bottom - left.bottom : right.top - left.top;
}

export function lowerRight(left: Span, right: Span): number {
  const taller = right.bottom - right.top > left.bottom - left.top;
  return taller ? left.top - right.top : left.bottom - right.bottom;
}
