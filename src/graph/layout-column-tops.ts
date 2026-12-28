import { boxFor, FRAME_TOP, type Context, type Item, type Span } from '@/graph/layout-items';
import { lowerRight, restingSpan, sameSpan, sharedProducer, upperLeft } from '@/graph/layout-spans';
import { boxOf, heightOf, TITLE_HEIGHT } from '@/graph/node-box';
import type { NodeId } from '@/graph/types';

type ArrangeMode = 'outer' | 'inner';

interface TopsState {
  readonly context: Context;
  readonly mode: ArrangeMode;
  readonly via: ReadonlyMap<NodeId, NodeId>;
  readonly columnAt: ReadonlyMap<NodeId, number>;
  readonly centers: Map<NodeId, number>;
  readonly halves: Map<NodeId, number>;
  readonly tops: Map<Item, number>;
  readonly laneIds: ReadonlySet<NodeId>;
  readonly nearestOf: Map<Item, readonly NodeId[]>;
  readonly anchoredTo: Set<NodeId>;
  readonly rested: { readonly item: Item; readonly index: number }[];
}

interface Block {
  readonly anchor: Span | null;
  readonly items: Item[];
}

interface Entry {
  readonly block: Block;
  readonly boxes: readonly number[];
  readonly total: number;
  desired: number;
}

export function columnTops(
  columns: readonly (readonly Item[])[],
  context: Context,
  mode: ArrangeMode,
  via: ReadonlyMap<NodeId, NodeId>,
): Map<Item, number> {
  const columnAt = new Map<NodeId, number>();
  columns.forEach((column, index) => {
    for (const item of column) for (const id of item.ids) columnAt.set(id, index);
  });
  const state: TopsState = {
    context,
    mode,
    via,
    columnAt,
    centers: new Map(),
    halves: new Map(),
    tops: new Map(),
    laneIds: new Set(via.keys()),
    nearestOf: new Map(),
    anchoredTo: new Set(),
    rested: [],
  };

  for (let index = columns.length - 1; index >= 0; index -= 1) {
    placeColumn(state, columns[index] ?? [], index);
  }
  realignRested(state);
  return state.tops;
}

function placeColumn(state: TopsState, column: readonly Item[], index: number): void {
  const { layout } = state.context;
  const blocks = columnBlocks(state, column, index);
  const entries = blocks.map((block) => blockEntry(state, block, index, blocks.length === 1));
  liftWideBox(state, entries, index);

  let ceiling: number | null = null;
  for (let k = entries.length - 1; k >= 0; k -= 1) {
    const entry = entries[k];
    if (entry === undefined) continue;
    if (entry.block.anchor !== null) ceiling = entry.desired;
    else if (ceiling !== null) {
      entry.desired = ceiling - layout.stackGap - entry.total;
      ceiling = entry.desired;
    }
  }

  let end = Number.NEGATIVE_INFINITY;
  for (const { block, boxes, desired } of entries) {
    let at = Number.isFinite(end) ? Math.max(desired, end + layout.stackGap) : desired;
    block.items.forEach((item, k) => {
      settle(state, item, at);
      at += (boxes[k] ?? 0) + layout.stackGap;
    });
    end = at - layout.stackGap;
  }
}

function liftWideBox(state: TopsState, entries: readonly Entry[], index: number): void {
  const [entry] = entries;
  const [item, ...rest] = entry?.block.items ?? [];
  if (!entry || !item || entries.length > 1 || rest.length > 0 || item.group === null) return;
  const nearest = Math.min(
    ...(state.nearestOf.get(item) ?? []).map((id) => state.columnAt.get(id) ?? 0),
  );
  const between = [...state.tops].filter(([other]) =>
    other.ids.some((id) => {
      const at = state.columnAt.get(id) ?? -1;
      return at > index && at < nearest;
    }),
  );
  if (!Number.isFinite(nearest) || between.length === 0) return;
  const ceiling = Math.min(...between.map(([, top]) => top));
  entry.desired = Math.min(
    entry.desired,
    ceiling - state.context.layout.stackGap - boxFor(item, state.context),
  );
}

function columnBlocks(state: TopsState, column: readonly Item[], index: number): Block[] {
  const anchors = column.map((item) => anchorOf(state, item, index));
  const live = anchors.filter((anchor): anchor is Span => anchor !== null);
  const aligned = live.length > 0 && live.every((anchor) => sameSpan(anchor, live[0] ?? null));
  if (column.length > 1 && !aligned && sharedProducer(column, state.context)) {
    return [{ anchor: state.mode === 'inner' ? unionSpan(live) : null, items: [...column] }];
  }
  const blocks: Block[] = [];
  column.forEach((item, k) => {
    const anchor = anchors[k] ?? null;
    const last = blocks.at(-1);
    if (last && anchor !== null && last.anchor !== null && sameSpan(last.anchor, anchor)) {
      last.items.push(item);
    } else {
      blocks.push({ anchor, items: [item] });
    }
  });
  return blocks;
}

function unionSpan(spans: readonly Span[]): Span | null {
  if (spans.length === 0) return null;
  return {
    top: Math.min(...spans.map(({ top }) => top)),
    bottom: Math.max(...spans.map(({ bottom }) => bottom)),
  };
}

function blockEntry(state: TopsState, block: Block, index: number, single: boolean): Entry {
  const { context } = state;
  const boxes = block.items.map((item) => boxFor(item, context));
  const total = boxes.reduce((sum, h) => sum + h, 0) + context.layout.stackGap * (boxes.length - 1);
  const desired = desiredTop(state, block, index, total);
  const first = block.items[0];
  if (block.anchor !== null) {
    for (const item of block.items)
      for (const id of state.nearestOf.get(item) ?? []) state.anchoredTo.add(id);
  } else if (state.mode === 'outer' && first && single && block.items.length === 1) {
    state.rested.push({ item: first, index });
  }
  return { block, boxes, total, desired };
}

function desiredTop(state: TopsState, block: Block, index: number, total: number): number {
  const { context } = state;
  const whole: Span = { top: 0, bottom: total };
  if (block.anchor !== null) {
    const feedsRight = (id: NodeId, item: Item): boolean =>
      feedsColumnRight(state, id, item, index);
    return upperLeft(block.anchor, spanWithin(context, block.items, feedsRight) ?? whole);
  }
  const first = block.items[0];
  if (state.mode === 'inner' || first === undefined) return 0;
  return lowerRight(
    restingSpan(first, context, state.laneIds),
    spanWithin(context, block.items, (id, item) => flowsThrough(context, id, item)) ??
      spanWithin(context, block.items, (id, item) => fedFromOutside(context, id, item)) ??
      whole,
  );
}

function realignRested(state: TopsState): void {
  const { context } = state;
  for (const { item, index } of state.rested) {
    if (item.ids.some((id) => state.anchoredTo.has(id))) continue;
    const span = settledSpan(state, item, index);
    if (span === null) continue;
    const own = (id: NodeId, of: Item): boolean =>
      [...(context.producers.get(id) ?? [])].some((from) => !of.ids.includes(from));
    const whole: Span = { top: 0, bottom: boxFor(item, context) };
    settle(state, item, lowerRight(span, spanWithin(context, [item], own) ?? whole));
  }
}

function settle(state: TopsState, item: Item, top: number): void {
  const { context } = state;
  const { layout } = context;
  state.tops.set(item, top);
  const inner = item.group !== null ? context.inner.get(item) : undefined;
  for (const id of item.ids) {
    const node = context.nodeOf.get(id);
    if (!node) continue;
    const y = inner ? top + FRAME_TOP + (inner.positions.get(id)?.[1] ?? 0) : top + TITLE_HEIGHT;
    state.centers.set(id, y + (heightOf(node, layout) - TITLE_HEIGHT) / 2);
    state.halves.set(id, boxOf(node, layout) / 2);
  }
}

function anchorOf(state: TopsState, item: Item, index: number): Span | null {
  const { context, columnAt, centers } = state;
  const own = new Set(item.ids);
  const targets = [
    ...new Set(
      item.ids.flatMap((id) =>
        [...(context.consumers.get(id) ?? [])].map((to) => state.via.get(to) ?? to),
      ),
    ),
  ].filter((to) => !own.has(to) && (columnAt.get(to) ?? -1) > index && centers.has(to));
  if (targets.length === 0) return null;
  const flowing = targets.filter((to) => (context.consumers.get(to)?.size ?? 0) > 0);
  const pool = flowing.length > 0 ? flowing : targets;
  const nearest = Math.min(...pool.map((to) => columnAt.get(to) ?? 0));
  const near = pool.filter((to) => columnAt.get(to) === nearest);
  state.nearestOf.set(item, near);
  return settledRange(state, near);
}

function settledSpan(state: TopsState, item: Item, index: number): Span | null {
  const { context, columnAt } = state;
  const own = new Set(item.ids);
  const rank = (id: NodeId): number => context.order.get(id) ?? 0;
  const first = Math.min(...item.ids.map(rank));
  const sources = [...new Set(item.ids.flatMap((id) => [...(context.producers.get(id) ?? [])]))]
    .filter((id) => !own.has(id) && !state.laneIds.has(id))
    .sort((a, b) => rank(b) - rank(a));
  const source = sources.find((id) => rank(id) < first) ?? sources[0];
  const at = source === undefined ? undefined : columnAt.get(source);
  if (source === undefined || at === undefined || at >= index) return null;
  const column = sources.filter((id) => columnAt.get(id) === at && state.centers.has(id));
  if (column.length === 0) return null;
  return settledRange(state, column);
}

function settledRange(state: TopsState, ids: readonly NodeId[]): Span {
  const edge = (id: NodeId, sign: number): number =>
    (state.centers.get(id) ?? 0) + sign * (state.halves.get(id) ?? 0);
  return {
    top: Math.min(...ids.map((id) => edge(id, -1))),
    bottom: Math.max(...ids.map((id) => edge(id, 1))),
  };
}

function spanWithin(
  context: Context,
  block: readonly Item[],
  pick: (id: NodeId, item: Item) => boolean,
): Span | null {
  const { layout } = context;
  const spans: (readonly [number, number])[] = [];
  let at = 0;
  for (const item of block) {
    const inner = item.group !== null ? context.inner.get(item) : undefined;
    for (const id of item.ids) {
      const node = context.nodeOf.get(id);
      if (!node || !pick(id, item)) continue;
      const top = inner ? at + FRAME_TOP + (inner.positions.get(id)?.[1] ?? 0) - TITLE_HEIGHT : at;
      spans.push([top, top + boxOf(node, layout)]);
    }
    at += boxFor(item, context) + layout.stackGap;
  }
  if (spans.length === 0) return null;
  return {
    top: Math.min(...spans.map(([top]) => top)),
    bottom: Math.max(...spans.map(([, end]) => end)),
  };
}

function feedsColumnRight(state: TopsState, id: NodeId, item: Item, index: number): boolean {
  return [...(state.context.consumers.get(id) ?? [])].some(
    (to) => !item.ids.includes(to) && (state.columnAt.get(state.via.get(to) ?? to) ?? -1) > index,
  );
}

function fedFromOutside(context: Context, id: NodeId, item: Item): boolean {
  return [...(context.producers.get(id) ?? [])].some((from) => !item.ids.includes(from));
}

function flowsThrough(context: Context, id: NodeId, item: Item): boolean {
  return fedFromOutside(context, id, item) && (context.consumers.get(id)?.size ?? 0) > 0;
}
