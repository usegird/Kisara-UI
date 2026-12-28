import type { Modifier } from '@dnd-kit/core';

export interface DragRange {
  readonly min: number;
  readonly max: number;
  readonly list: HTMLElement;
  readonly scrollLeft: number;
}

export function withinTabs(range: DragRange | null): Modifier {
  return ({ transform }) => {
    if (range === null) return { ...transform, y: 0 };
    const scrolled = range.list.scrollLeft - range.scrollLeft;
    const x = Math.min(Math.max(transform.x, range.min - scrolled), range.max - scrolled);
    return { ...transform, x, y: 0 };
  };
}

export function dragRangeOf(
  tabs: HTMLElement | null,
  scroller: HTMLElement | null,
  index: number,
): DragRange | null {
  const first = tabs?.firstElementChild?.getBoundingClientRect();
  const last = tabs?.lastElementChild?.getBoundingClientRect();
  const active = tabs?.children.item(index)?.getBoundingClientRect();
  if (scroller === null || first === undefined || last === undefined || active === undefined) {
    return null;
  }
  return {
    min: first.left - active.left,
    max: last.right - active.right,
    list: scroller,
    scrollLeft: scroller.scrollLeft,
  };
}
