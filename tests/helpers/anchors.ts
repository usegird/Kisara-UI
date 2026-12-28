import { createStore } from 'zustand';

import type {
  AnchorPositions,
  AnchorRect,
  AnchorRegistry,
  Rects,
} from '@/hooks/ui/use-anchor-registry';

export function anchorRect(top: number, bottom: number, left = 0, right = 100): AnchorRect {
  return { left, right, top, bottom, centerY: (top + bottom) / 2 };
}

export function edgeRect(left: number, top: number, right: number, bottom: number): AnchorRect {
  return { left, top, right, bottom, centerY: (top + bottom) / 2 };
}

export function rectsOf(entries: Record<string, AnchorRect>): Rects {
  return new Map(Object.entries(entries));
}

export function fixedAnchors(rects: Rects): AnchorRegistry {
  return {
    attachContainer: () => {},
    register: () => () => {},
    positions: createStore<AnchorPositions>(() => ({ rects })),
    remeasure: () => {},
    localPoint: (x, y) => ({ x, y }),
  };
}
