import { columnTops } from '@/graph/layout-column-tops';
import {
  boxFor,
  FRAME_TOP,
  ORDER_STEP,
  sidePad,
  widthFor,
  type Arranged,
  type Box,
  type Context,
  type Item,
  type PlaceState,
  type Positions,
} from '@/graph/layout-items';
import { findLanes, laneVia, placeLane } from '@/graph/layout-lanes';
import { pullTowardUse } from '@/graph/layout-pull';
import { TITLE_HEIGHT } from '@/graph/node-box';
import type { NodeId } from '@/graph/types';

function splitColumns(
  items: readonly Item[],
  feeds: (from: Item, to: Item) => boolean,
  sharesExit: (a: Item, b: Item) => boolean,
): Item[][] {
  const columns: Item[][] = [];
  let run: Item[] = [];
  let target: readonly Item[] | null = null;

  for (const item of [...items].reverse()) {
    const right = target;
    const into = (u: Item): boolean => right?.some((t) => feeds(u, t)) ?? false;
    const related = (u: Item): boolean => feeds(item, u) || feeds(u, item);
    const sibling = items.some((p) => feeds(p, item) && run.every((u) => feeds(p, u)));
    const exits = right === null && run.every((u) => sharesExit(item, u));
    const stacks = (into(item) && run.every(into)) || sibling || exits;
    if (run.length > 0 && stacks && !run.some(related)) {
      run.unshift(item);
      continue;
    }
    if (run.length > 0) {
      columns.unshift(run);
      target = run;
    }
    run = [item];
  }
  if (run.length > 0) columns.unshift(run);
  return columns;
}

interface ColumnRun {
  readonly items: readonly Item[];
  readonly columns: readonly (readonly Item[])[];
  readonly linked: (item: Item) => boolean;
  readonly skip: ReadonlySet<Item>;
}

export function arrange(
  items: readonly Item[],
  context: Context,
  mode: 'outer' | 'inner',
): Arranged {
  const { layout } = context;
  const linked = (item: Item): boolean => item.ids.some((id) => context.linked.has(id));

  const firstLinked = items.findIndex(linked);
  const lastLinked = items.findLastIndex(linked);
  const head = firstLinked < 0 ? [...items] : items.slice(0, firstLinked);
  const tail = firstLinked < 0 ? [] : items.slice(lastLinked + 1).filter((item) => !linked(item));

  const lanes = findLanes(items, context);
  const inLane = new Set(lanes.flatMap((lane) => lane.items));

  const columns = splitColumns(
    items.filter((item) => linked(item) && !inLane.has(item)),
    (from, to) => feeds(context, from, to),
    (a, b) => sharesExit(context, items, a, b),
  );

  const tops = columnTops(columns, context, mode, laneVia(lanes, context));
  const firstTop = tops.size > 0 ? Math.min(...tops.values()) : 0;

  const origin = mode === 'outer' ? layout.startX : 0;
  const state: PlaceState = { context, tops, xOf: new Map(), placed: [], rightOf: new Map() };

  let cursor = origin - ORDER_STEP;
  if (head.length > 0) {
    stackColumn(state, head, origin, firstTop);
    cursor = origin;
  }

  const band: Item[] = [];
  const skip = new Set([...head, ...tail, ...inLane]);
  cursor = placeColumns(state, { items, columns, linked, skip }, cursor, band);
  pullTowardUse(state, { columns, band, origin: head.length > 0 ? null : origin });
  cursor = Math.max(cursor, ...columns.flat().map((item) => state.xOf.get(item) ?? cursor));

  for (const lane of lanes) placeLane(lane, state);
  cursor = shiftIntoFrame(state, origin, cursor);

  if (tail.length > 0) {
    const right = Math.max(origin, ...state.placed.map((box) => box.right + layout.gap));
    stackColumn(state, tail, Math.max(cursor + ORDER_STEP, right), firstTop);
  }

  const below = placeBand(state, band, origin);
  return arrangedOf(items, state, below, origin);
}

function stackColumn(state: PlaceState, column: readonly Item[], x: number, from: number): void {
  const { context } = state;
  let top = from;
  for (const item of column) {
    const width = widthFor(item, context);
    state.xOf.set(item, x);
    state.tops.set(item, top);
    state.placed.push({ left: x, right: x + width, top, bottom: top + boxFor(item, context) });
    top += boxFor(item, context) + context.layout.stackGap;
  }
}

function placeColumns(
  state: PlaceState,
  { items, columns, linked, skip }: ColumnRun,
  start: number,
  band: Item[],
): number {
  const { context, xOf } = state;
  const columnOf = new Map<Item, readonly Item[]>();
  for (const column of columns) for (const item of column) columnOf.set(item, column);

  let cursor = start;
  let inRun = false;
  for (const item of items) {
    if (skip.has(item)) continue;
    if (!linked(item)) {
      if (!inRun) cursor += ORDER_STEP;
      inRun = true;
      xOf.set(item, cursor);
      band.push(item);
      continue;
    }
    const column = columnOf.get(item);
    if (!column || xOf.has(item)) continue;
    inRun = false;

    const lefts = memberLefts(state, column, columnLeft(state, column, cursor + ORDER_STEP));
    for (const member of column) {
      const x = lefts.get(member) ?? cursor + ORDER_STEP;
      const top = state.tops.get(member) ?? 0;
      const width = widthFor(member, context);
      const pad = sidePad(member);
      xOf.set(member, x);
      state.placed.push({
        left: x - pad,
        right: x + width + pad,
        top,
        bottom: top + boxFor(member, context),
      });
      for (const id of member.ids) state.rightOf.set(id, x + width);
      cursor = Math.max(cursor, x);
    }
  }
  return cursor;
}

function memberLefts(
  { context }: PlaceState,
  column: readonly Item[],
  left: number,
): Map<Item, number> {
  const lefts = new Map(column.map((item) => [item, left]));
  const grouped = column.some((item) => item.group !== null);
  if (!grouped || column.every((item) => item.group !== null)) return lefts;

  const right = left + Math.max(...column.map((item) => widthFor(item, context)));
  let limit = Number.POSITIVE_INFINITY;
  for (const item of [...column].reverse()) {
    const wanted = feedsOutside(context, column, item) ? right - widthFor(item, context) : left;
    limit = Math.min(limit, wanted);
    lefts.set(item, limit);
  }
  return lefts;
}

function feedsOutside(context: Context, column: readonly Item[], item: Item): boolean {
  const own = new Set(column.flatMap((member) => member.ids));
  return item.ids.some((id) => [...(context.consumers.get(id) ?? [])].some((to) => !own.has(to)));
}

function shiftIntoFrame(state: PlaceState, origin: number, cursor: number): number {
  const { placed, xOf } = state;
  const shift = origin - Math.min(origin, ...placed.map((box) => box.left));
  if (shift <= 0) return cursor;
  for (const [item, x] of xOf) xOf.set(item, x + shift);
  placed.splice(
    0,
    placed.length,
    ...placed.map((box) => ({ ...box, left: box.left + shift, right: box.right + shift })),
  );
  return cursor + shift;
}

function placeBand(state: PlaceState, band: readonly Item[], origin: number): Box[] {
  const { context, placed } = state;
  const { layout } = context;
  const floor = Math.max(Number.NEGATIVE_INFINITY, ...placed.map((box) => box.bottom));
  const bandTop = Number.isFinite(floor) ? floor + layout.stackGap : 0;
  const below: Box[] = [];
  for (const item of band) {
    const x = state.xOf.get(item) ?? origin;
    const width = widthFor(item, context);
    const overlaps = (box: Box): boolean =>
      x < box.right + layout.stackGap && box.left < x + width + layout.stackGap;
    const above = placed.filter(overlaps);
    let top =
      above.length > 0 ? Math.max(...above.map((box) => box.bottom)) + layout.stackGap : bandTop;
    for (const box of below) if (overlaps(box)) top = Math.max(top, box.bottom + layout.stackGap);
    state.tops.set(item, top);
    below.push({ left: x, right: x + width, top, bottom: top + boxFor(item, context) });
  }
  return below;
}

function arrangedOf(
  items: readonly Item[],
  state: PlaceState,
  below: readonly Box[],
  origin: number,
): Arranged {
  const positions: Positions = new Map();
  for (const item of items) {
    const x = state.xOf.get(item);
    const top = state.tops.get(item);
    if (x === undefined || top === undefined) continue;
    const inner = item.group !== null ? state.context.inner.get(item) : undefined;
    if (inner) {
      for (const [id, [ix, iy]] of inner.positions) {
        positions.set(id, [x + ix, top + FRAME_TOP + iy]);
      }
    } else {
      positions.set(item.ids[0] ?? -1, [x, top + TITLE_HEIGHT]);
    }
  }

  const all = [...state.placed, ...below];
  return {
    positions,
    width: Math.max(origin, ...all.map((box) => box.right)) - origin,
    top: Math.min(Number.POSITIVE_INFINITY, ...all.map((box) => box.top)),
    bottom: Math.max(Number.NEGATIVE_INFINITY, ...all.map((box) => box.bottom)),
  };
}

function columnLeft(state: PlaceState, column: readonly Item[], start: number): number {
  const { context } = state;
  const { layout } = context;
  let x = start;
  for (const member of column) {
    const top = state.tops.get(member) ?? 0;
    const bottom = top + boxFor(member, context);
    const pad = sidePad(member);
    for (const box of state.placed) {
      if (top < box.bottom + layout.stackGap && box.top < bottom + layout.stackGap) {
        x = Math.max(x, box.right + layout.gap + pad);
      }
    }
    for (const id of member.ids) {
      for (const from of context.producers.get(id) ?? []) {
        const right = state.rightOf.get(from);
        if (right !== undefined && !member.ids.includes(from)) {
          x = Math.max(x, right + layout.gap + pad);
        }
      }
    }
  }
  return x;
}

function feeds(context: Context, from: Item, to: Item): boolean {
  return from.ids.some((id) => to.ids.some((t) => context.consumers.get(id)?.has(t) ?? false));
}

function sharesExit(context: Context, items: readonly Item[], a: Item, b: Item): boolean {
  const inside = new Set(items.flatMap((item) => item.ids));
  const exits = (item: Item): NodeId[] =>
    item.ids
      .flatMap((id) => [...(context.consumers.get(id) ?? [])])
      .filter((to) => !inside.has(to));
  const others = new Set(exits(b));
  return exits(a).some((to) => others.has(to));
}
