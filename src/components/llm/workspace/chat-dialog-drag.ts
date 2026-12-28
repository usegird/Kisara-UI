import type { ClientRect, UniqueIdentifier } from '@dnd-kit/core';

import { movedBookDialog, placedBook, placedShared, sharedIdOf } from '@/chat/outline';
import type { ChatChoicePlace } from '@/store/settings-fields/chat-image';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

export const CHOICE_DRAG_ID = 'chat-choices';

export const OFFERED_DRAG_ID = 'chat-offered';

const BOOK_DRAG_PREFIX = 'chat-book:';

const SLOT_PREFIX = 'slot-';

const JUMP_RATIO = { before: 0.25, after: 0.75 } as const;

export type DialogItem = 'choices' | 'offered' | `book:${string}`;

export function bookItemOf(bookId: string): DialogItem {
  return `book:${bookId}`;
}

export function bookDragIdOf(bookId: string): string {
  return `${BOOK_DRAG_PREFIX}${bookId}`;
}

export function dialogOf(id: UniqueIdentifier | undefined): DialogItem | null {
  if (id === CHOICE_DRAG_ID) return 'choices';
  if (id === OFFERED_DRAG_ID) return 'offered';
  if (typeof id === 'string' && id.startsWith(BOOK_DRAG_PREFIX)) {
    return bookItemOf(id.slice(BOOK_DRAG_PREFIX.length));
  }
  return null;
}

export function slotIdOf(item: DialogItem): string {
  return `${SLOT_PREFIX}${item}`;
}

export function slotOf(id: UniqueIdentifier | undefined): DialogItem | null {
  if (typeof id !== 'string' || !id.startsWith(SLOT_PREFIX)) return null;
  const item = id.slice(SLOT_PREFIX.length);
  if (item === 'choices' || item === 'offered') return item;
  return item.startsWith('book:') ? bookItemOf(item.slice('book:'.length)) : null;
}

function bookIdOf(item: DialogItem): string | null {
  return item === 'choices' || item === 'offered' ? null : item.slice('book:'.length);
}

export function dialogPlaceOf(chatId: string, item: DialogItem): ChatChoicePlace {
  if (item === 'offered') return useSettingsStore.getState().chatOfferedPlace;
  const bookId = bookIdOf(item);
  if (bookId === null) return useSettingsStore.getState().chatChoicePlace;
  const chat = useChatStore.getState().chats[chatId];
  const shared = sharedIdOf(bookId);
  if (shared !== null) {
    return chat?.sharedDialogs?.find((item) => item.id === shared)?.place ?? 'right';
  }
  return chat?.lorebooks?.find((book) => book.id === bookId)?.dialog?.place ?? 'right';
}

export function placeDialog(chatId: string, item: DialogItem, place: ChatChoicePlace): void {
  if (item === 'offered') {
    useSettingsStore.getState().setChatOfferedPlace(place);
    return;
  }
  const bookId = bookIdOf(item);
  if (bookId === null) {
    useSettingsStore.getState().setChatChoicePlace(place);
    return;
  }
  const store = useChatStore.getState();
  const shared = sharedIdOf(bookId);
  if (shared !== null) {
    const dialogs = store.chats[chatId]?.sharedDialogs ?? [];
    store.update(chatId, { sharedDialogs: placedShared(dialogs, shared, place) });
    return;
  }
  store.update(chatId, {
    lorebooks: placedBook(store.chats[chatId]?.lorebooks ?? [], bookId, place),
  });
}

export function dropOnDialog(
  chatId: string,
  item: DialogItem,
  target: { readonly item: DialogItem; readonly rect: ClientRect },
  pointY: number,
): void {
  if (item === 'offered' || target.item === 'offered') {
    placeDialog(chatId, item, dialogPlaceOf(chatId, target.item));
    return;
  }
  const before = pointY < target.rect.top + target.rect.height / 2;
  const moving = bookIdOf(item);
  const onto = bookIdOf(target.item);
  const settings = useSettingsStore.getState();
  const mixed =
    (moving !== null && sharedIdOf(moving) !== null) ||
    (onto !== null && sharedIdOf(onto) !== null);
  if (moving !== null && onto !== null && mixed) {
    placeDialog(chatId, item, dialogPlaceOf(chatId, target.item));
    return;
  }
  if (moving !== null && onto !== null) {
    const store = useChatStore.getState();
    const books = store.chats[chatId]?.lorebooks ?? [];
    store.update(chatId, { lorebooks: movedBookDialog(books, moving, onto, before) });
    return;
  }
  placeDialog(chatId, item, dialogPlaceOf(chatId, target.item));
  settings.setChatTemplatesFirst(item === 'choices' ? before : !before);
}

export const DIALOG_ATTRIBUTE = 'data-choice-dialog';

export function containsPoint(
  rect: ClientRect,
  point: { readonly x: number; readonly y: number },
): boolean {
  return (
    point.x >= rect.left &&
    point.x <= rect.left + rect.width &&
    point.y >= rect.top &&
    point.y <= rect.top + rect.height
  );
}

export function nextDialogPoint(
  slots: readonly ClientRect[],
  x: number,
  fromY: number,
  dy: number,
): { readonly x: number; readonly y: number } | null {
  const points = slots
    .filter((rect) => x >= rect.left && x <= rect.left + rect.width)
    .flatMap((rect) =>
      [JUMP_RATIO.before, JUMP_RATIO.after].map((ratio) => ({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height * ratio,
      })),
    );
  const ahead = points.filter((point) => (dy > 0 ? point.y > fromY + 1 : point.y < fromY - 1));
  if (ahead.length === 0) return null;
  return ahead.reduce((best, point) =>
    Math.abs(point.y - fromY) < Math.abs(best.y - fromY) ? point : best,
  );
}

export function nearestDialogIn(
  chatId: string,
  item: DialogItem,
  place: ChatChoicePlace,
  pointY: number,
): { readonly item: DialogItem; readonly rect: ClientRect } | null {
  let best: { readonly item: DialogItem; readonly rect: ClientRect } | null = null;
  for (const frame of document.querySelectorAll(`[${DIALOG_ATTRIBUTE}]`)) {
    const other = slotOf(`${SLOT_PREFIX}${frame.getAttribute(DIALOG_ATTRIBUTE) ?? ''}`);
    if (other === null || other === item || dialogPlaceOf(chatId, other) !== place) continue;
    const rect = frame.getBoundingClientRect();
    const distance = Math.abs(rect.top + rect.height / 2 - pointY);
    const bestDistance =
      best === null
        ? Number.POSITIVE_INFINITY
        : Math.abs(best.rect.top + best.rect.height / 2 - pointY);
    if (distance < bestDistance) best = { item: other, rect };
  }
  return best;
}
