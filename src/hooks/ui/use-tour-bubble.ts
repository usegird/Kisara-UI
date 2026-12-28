import { useEffect, useState } from 'react';

import { useDragFrom, type DragHandlers } from '@/hooks/ui/use-drag-from';
import type { TourSide } from '@/store/use-tour-store';

const BUBBLE_ROOM_X = 308;
const BUBBLE_ROOM_Y = 240;

const NOT_A_HANDLE = 'button, a, input, select, textarea, p';

export interface BubbleOffset {
  readonly x: number;
  readonly y: number;
}

const NO_OFFSET: BubbleOffset = { x: 0, y: 0 };

interface DragStart {
  readonly offset: BubbleOffset;
  readonly rect: DOMRect;
}

export interface TourPlacement {
  readonly side: TourSide;
  readonly fits: boolean;
}

export function useTourSide(
  element: HTMLElement | null,
  fixed: TourSide | undefined,
): TourPlacement {
  const [placement, setPlacement] = useState<TourPlacement>({
    side: fixed ?? 'bottom',
    fits: true,
  });

  useEffect(() => {
    if (element === null) return;
    const update = (): void => {
      if (typeof element.scrollIntoView === 'function') {
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      const next = placementOf(element.getBoundingClientRect(), fixed);
      setPlacement((current) =>
        current.side === next.side && current.fits === next.fits ? current : next,
      );
    };
    update();
    globalThis.addEventListener('resize', update);
    return () => globalThis.removeEventListener('resize', update);
  }, [element, fixed]);

  return placement;
}

export function useBubbleDrag(): {
  readonly offset: BubbleOffset;
  readonly handlers: DragHandlers;
} {
  const [offset, setOffset] = useState<BubbleOffset>(NO_OFFSET);
  const handlers = useDragFrom<DragStart>(
    (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(NOT_A_HANDLE) !== null) return null;
      return { offset, rect: event.currentTarget.getBoundingClientRect() };
    },
    (from, dx, dy) => setOffset(clampedOffset(from, dx, dy)),
  );
  return { offset, handlers };
}

function placementOf(rect: DOMRect, fixed: TourSide | undefined): TourPlacement {
  const room: Readonly<Record<TourSide, number>> = {
    top: rect.top,
    bottom: globalThis.innerHeight - rect.bottom,
    left: rect.left,
    right: globalThis.innerWidth - rect.right,
  };
  const fitsOn = (side: TourSide): boolean =>
    room[side] >= (side === 'top' || side === 'bottom' ? BUBBLE_ROOM_Y : BUBBLE_ROOM_X);
  if (fixed !== undefined) return { side: fixed, fits: fitsOn(fixed) };
  const sides: readonly TourSide[] = ['bottom', 'top', 'right', 'left'];
  const fitting = sides.filter(fitsOn);
  const candidates = fitting.length > 0 ? fitting : sides;
  const side = candidates.reduce((best, next) => (room[next] > room[best] ? next : best));
  return { side, fits: fitting.length > 0 };
}

function clampedOffset(from: DragStart, dx: number, dy: number): BubbleOffset {
  const { rect, offset } = from;
  const x = clamp(dx, -rect.left, globalThis.innerWidth - rect.right);
  const y = clamp(dy, -rect.top, globalThis.innerHeight - rect.bottom);
  return { x: offset.x + x, y: offset.y + y };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}
