// @vitest-environment jsdom
import type { ClientRect, CollisionDetection, DroppableContainer } from '@dnd-kit/core';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useSortCollision } from '@/components/comfy/flow/use-sort-collision';

import { clientBox as box } from '../helpers/dnd';

type Args = Parameters<CollisionDetection>[0];

function card(id: number): DroppableContainer {
  const current = { sortable: { containerId: 'cards' } };
  return { id, key: String(id), data: { current }, disabled: false } as never;
}

function argsOf(rects: Map<number, ClientRect>): Args {
  return {
    active: { id: 1, data: { current: { sortable: { containerId: 'cards' } } } },
    collisionRect: box(0, 40),
    droppableRects: rects,
    droppableContainers: [...rects.keys()].map(card),
    pointerCoordinates: { x: 50, y: 20 },
  } as unknown as Args;
}

afterEach(() => {
  cleanup();
});

describe('並べ替えの当たり判定の位置', () => {
  it('掴んだあとに現れたカードの位置は足し、留めた位置は書き換えない', () => {
    const { result } = renderHook(() => useSortCollision());
    const sort = result.current;
    sort.begin(true, null);

    sort.collisionDetection(
      argsOf(
        new Map([
          [1, box(0, 40)],
          [2, box(50, 40)],
        ]),
      ),
    );
    sort.collisionDetection(
      argsOf(
        new Map([
          [1, box(0, 40)],
          [2, box(500, 40)],
          [3, box(100, 40)],
        ]),
      ),
    );

    expect(sort.rectOf(2, null)).toEqual(box(50, 40));
    expect(sort.rectOf(3, null)).toEqual(box(100, 40));
  });

  it('掴み終えたら留めた位置を捨てる', () => {
    const { result } = renderHook(() => useSortCollision());
    const sort = result.current;
    sort.begin(true, null);
    sort.collisionDetection(argsOf(new Map([[1, box(0, 40)]])));

    sort.end();
    expect(sort.rectOf(1, null)).toBeNull();
  });
});
