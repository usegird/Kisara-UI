import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import { getEventCoordinates } from '@dnd-kit/utilities';
import { useState } from 'react';

import type { ChatImageFrame } from '@/chat/image-frame';
import {
  dialogOf,
  dialogPlaceOf,
  dropOnDialog,
  nearestDialogIn,
  placeDialog,
  slotOf,
  type DialogItem,
} from '@/components/llm/workspace/chat-dialog-drag';
import type { CardSize } from '@/components/llm/workspace/ChatImageDrop';
import { useImageFrame } from '@/components/llm/workspace/use-image-frame';
import { CHAT_IMAGE_PLACES, type ChatImagePlace } from '@/store/settings-fields/chat-image';
import { useSettingsStore } from '@/store/use-settings-store';

export type DragItem = 'avatar' | DialogItem;

export interface AvatarDrag {
  readonly dragging: DragItem | null;
  readonly over: ChatImagePlace | null;
  readonly target: ChatImagePlace;
  readonly frame: ChatImageFrame;
  readonly card: CardSize | null;
  readonly measure: (size: CardSize) => void;
  readonly onDragStart: (event: DragStartEvent) => void;
  readonly onDragOver: (event: DragOverEvent) => void;
  readonly onDragCancel: () => void;
  readonly onDragEnd: (event: DragEndEvent) => void;
}

export function useAvatarDrag(chatId: string): AvatarDrag {
  const imagePlace = useSettingsStore((state) => state.chatImagePlace);
  const frame = useImageFrame(chatId);
  const [dragging, setDragging] = useState<DragItem | null>(null);
  const [over, setOver] = useState<ChatImagePlace | null>(null);
  const [card, setCard] = useState<CardSize | null>(null);
  const [from, setFrom] = useState<ChatImagePlace>(imagePlace);
  const target = over ?? (dragging === 'avatar' || dragging === null ? imagePlace : from);

  const stop = (): void => {
    setDragging(null);
    setOver(null);
    setCard(null);
  };
  return {
    dragging,
    over,
    target,
    frame,
    card,
    measure: (size) =>
      setCard((prev) => (prev?.width === size.width && prev.height === size.height ? prev : size)),
    onDragStart: ({ active }) => {
      const item = dialogOf(active.id);
      setDragging(item ?? 'avatar');
      if (item !== null) setFrom(dialogPlaceOf(chatId, item));
      const rect = active.rect.current.initial;
      if (item !== null && rect !== null) setCard({ width: rect.width, height: rect.height });
    },
    onDragOver: ({ over: zone }) => setOver(placeOf(zone?.id)),
    onDragCancel: stop,
    onDragEnd: (event) => {
      stop();
      const item = dialogOf(event.active.id);
      const zone = event.over;
      const onto = slotOf(zone?.id);
      if (item !== null && zone !== null && onto !== null && onto !== item) {
        dropOnDialog(chatId, item, { item: onto, rect: zone.rect }, dropPointY(event));
        return;
      }
      const next = placeOf(zone?.id);
      if (next === null) return;
      if (item === null) {
        useSettingsStore.getState().setChatImagePlace(next);
        return;
      }
      if (next === 'background') return;
      const pointY = dropPointY(event);
      const near = nearestDialogIn(chatId, item, next, pointY);
      if (near === null) placeDialog(chatId, item, next);
      else dropOnDialog(chatId, item, near, pointY);
    },
  };
}

function dropPointY({ active, activatorEvent, delta }: DragEndEvent): number {
  const start = getEventCoordinates(activatorEvent);
  if (start !== null) return start.y + delta.y;
  const rect = active.rect.current.translated;
  return rect === null ? Number.NaN : rect.top + rect.height / 2;
}

function placeOf(id: unknown): ChatImagePlace | null {
  return CHAT_IMAGE_PLACES.find((item) => item === id) ?? null;
}
