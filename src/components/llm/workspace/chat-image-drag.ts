import {
  closestCenter,
  KeyboardCode,
  pointerWithin,
  type ClientRect,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
  type Modifier,
} from '@dnd-kit/core';
import { getEventCoordinates } from '@dnd-kit/utilities';

import {
  containsPoint,
  dialogOf,
  dialogPlaceOf,
  nextDialogPoint,
  slotIdOf,
  slotOf,
  type DialogItem,
} from '@/components/llm/workspace/chat-dialog-drag';
import { CHAT_IMAGE_PLACES, type ChatImagePlace } from '@/store/settings-fields/chat-image';
import { useSettingsStore } from '@/store/use-settings-store';

export const DRAG_ID = 'chat-image';

const CELL: Readonly<Record<ChatImagePlace, readonly [number, number]>> = {
  left: [-1, 0],
  right: [1, 0],
  top: [0, -1],
  aboveInput: [0, 1],
  background: [0, 0],
};

const KEY_DIRECTION: Readonly<Partial<Record<string, readonly [number, number]>>> = {
  [KeyboardCode.Left]: [-1, 0],
  [KeyboardCode.Right]: [1, 0],
  [KeyboardCode.Up]: [0, -1],
  [KeyboardCode.Down]: [0, 1],
};

const step = (value: number, delta: number): number => Math.max(-1, Math.min(1, value + delta));

export function createJumpToZone(chatId: string): KeyboardCoordinateGetter {
  return (event, { context, currentCoordinates }) => {
    const direction = KEY_DIRECTION[event.code];
    if (direction === undefined) return currentCoordinates;
    const item = dialogOf(context.active?.id);
    const active = context.active?.rect.current.translated;
    const toCenter = (x: number, y: number): { x: number; y: number } => ({
      x: x - (active?.width ?? 0) / 2,
      y: y - (active?.height ?? 0) / 2,
    });
    const slot = item === null ? null : jumpToDialog(item, context, direction[1]);
    if (slot !== null) {
      event.preventDefault();
      return toCenter(slot.x, slot.y);
    }
    const overDialog = slotOf(context.over?.id);
    const current =
      overDialog === null
        ? CHAT_IMAGE_PLACES.find((place) => place === context.over?.id)
        : dialogPlaceOf(chatId, overDialog);
    const now =
      item === null ? useSettingsStore.getState().chatImagePlace : dialogPlaceOf(chatId, item);
    const next = nextZone(current ?? now, direction, item !== null);
    const rect = context.droppableRects.get(next);
    if (rect === undefined) return currentCoordinates;
    event.preventDefault();
    return toCenter(rect.left + rect.width / 2, rect.top + rect.height / 2);
  };
}

function jumpToDialog(
  item: DialogItem,
  context: Parameters<KeyboardCoordinateGetter>[1]['context'],
  dy: number,
): { readonly x: number; readonly y: number } | null {
  const active = context.active?.rect.current.translated;
  if (dy === 0 || active == null) return null;
  return nextDialogPoint(
    otherSlotRects(item, context.droppableRects),
    active.left + active.width / 2,
    active.top + active.height / 2,
    dy,
  );
}

function otherSlotRects(
  item: DialogItem,
  rects: Parameters<CollisionDetection>[0]['droppableRects'],
): ClientRect[] {
  const own = slotIdOf(item);
  return [...rects.entries()].flatMap(([id, rect]) =>
    slotOf(id) !== null && id !== own ? [rect] : [],
  );
}

export const centerOnCursor: Modifier = ({ activatorEvent, draggingNodeRect, transform }) => {
  const point = activatorEvent === null ? null : getEventCoordinates(activatorEvent);
  if (point === null || draggingNodeRect === null) return transform;
  return {
    ...transform,
    x: transform.x + point.x - draggingNodeRect.left - draggingNodeRect.width / 2,
    y: transform.y + point.y - draggingNodeRect.top - draggingNodeRect.height / 2,
  };
};

export const collision: CollisionDetection = (args) => {
  const base = (
    args.pointerCoordinates === null ? closestCenter(args) : pointerWithin(args)
  ).filter((found) => slotOf(found.id) === null);
  const item = dialogOf(args.active.id);
  if (item === null) return base;
  const { collisionRect } = args;
  const point = args.pointerCoordinates ?? {
    x: collisionRect.left + collisionRect.width / 2,
    y: collisionRect.top + collisionRect.height / 2,
  };
  const own = slotIdOf(item);
  for (const [id, rect] of args.droppableRects.entries()) {
    if (slotOf(id) !== null && id !== own && containsPoint(rect, point)) return [{ id }];
  }
  return base;
};

export type PreviewSlot = 'outer' | 'top' | 'aboveInput' | 'background';

function nextZone(
  from: ChatImagePlace,
  [dx, dy]: readonly [number, number],
  choices: boolean,
): ChatImagePlace {
  const [x, y] = CELL[from];
  if (dx !== 0) return placeAt(step(x, dx), choices ? -1 : 0);
  const next = placeAt(0, step(y, dy));
  return choices && next === 'background' ? placeAt(0, step(y, dy * 2)) : next;
}

export function previewSlotOf(place: ChatImagePlace): PreviewSlot {
  return place === 'left' || place === 'right' ? 'outer' : place;
}

function placeAt(x: number, y: number): ChatImagePlace {
  if (x < 0) return 'left';
  if (x > 0) return 'right';
  if (y < 0) return 'top';
  if (y > 0) return 'aboveInput';
  return 'background';
}
