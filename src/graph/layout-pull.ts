import {
  boxFor,
  ORDER_STEP,
  sidePad,
  widthFor,
  type Box,
  type Item,
  type PlaceState,
} from '@/graph/layout-items';

interface PullRun {
  readonly columns: readonly (readonly Item[])[];
  readonly band: readonly Item[];
  readonly origin: number | null;
}

export function pullTowardUse(state: PlaceState, { columns, band, origin }: PullRun): void {
  const { xOf } = state;
  const boxes = new Map<Item, Box>();
  for (const item of columns.flat()) boxes.set(item, boxOfItem(state, item));

  const settled: Item[] = [];
  for (const column of [...columns].reverse()) {
    const room = roomOf(state, column, { settled, band, boxes });
    if (room > 0) {
      for (const item of column) {
        xOf.set(item, (xOf.get(item) ?? 0) + room);
        boxes.set(item, boxOfItem(state, item));
      }
    }
    settled.push(...column);
  }

  const shift = origin === null || settled.length === 0 ? 0 : leftOf(state, settled, band) - origin;
  if (shift > 0) {
    for (const item of [...settled, ...band]) xOf.set(item, (xOf.get(item) ?? 0) - shift);
  }
  const others = state.placed.filter((_, at) => at < state.placed.length - settled.length);
  state.placed.splice(
    0,
    state.placed.length,
    ...others,
    ...columns.flat().map((item) => boxOfItem(state, item)),
  );
}

interface Surroundings {
  readonly settled: readonly Item[];
  readonly band: readonly Item[];
  readonly boxes: ReadonlyMap<Item, Box>;
}

function roomOf(
  state: PlaceState,
  column: readonly Item[],
  { settled, band, boxes }: Surroundings,
): number {
  const { context, xOf } = state;
  const { gap, stackGap } = context.layout;
  const left = Math.max(...column.map((item) => xOf.get(item) ?? 0));
  let room = Number.POSITIVE_INFINITY;
  let used = false;
  for (const item of column) {
    const box = boxes.get(item);
    if (!box) continue;
    for (const other of settled) {
      const next = boxes.get(other);
      if (!next) continue;
      const feeds = item.ids.some((id) =>
        other.ids.some((to) => context.consumers.get(id)?.has(to) ?? false),
      );
      used ||= feeds;
      const beside = box.top < next.bottom + stackGap && next.top < box.bottom + stackGap;
      if (feeds || beside) room = Math.min(room, next.left - gap - box.right);
    }
  }
  if (!used) return 0;
  const later = [...settled, ...band].map((item) => xOf.get(item) ?? 0).filter((x) => x > left);
  return Math.min(room, Math.min(...later) - ORDER_STEP - left);
}

function boxOfItem({ context, xOf, tops }: PlaceState, item: Item): Box {
  const x = xOf.get(item) ?? 0;
  const top = tops.get(item) ?? 0;
  const pad = sidePad(item);
  return {
    left: x - pad,
    right: x + widthFor(item, context) + pad,
    top,
    bottom: top + boxFor(item, context),
  };
}

function leftOf({ xOf }: PlaceState, items: readonly Item[], band: readonly Item[]): number {
  return Math.min(...[...items, ...band].map((item) => xOf.get(item) ?? Infinity));
}
