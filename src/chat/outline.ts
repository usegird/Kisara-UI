import { DIALOG_PLACES, type DialogPlace, type LoreEntry, type OwnLorebook } from '@/chat/lore';
import type { Chat, SharedDialog } from '@/chat/types';
import { isRecord } from '@/lib/guards';

export const DEFAULT_DIALOG_PLACE: DialogPlace = 'right';

export function dialogBooksOf(chat: Pick<Chat, 'lorebooks'>): readonly OwnLorebook[] {
  return (chat.lorebooks ?? []).filter((book) => book.dialog !== undefined);
}

export function entryTitle(entry: Pick<LoreEntry, 'comment' | 'content'>): string {
  const comment = entry.comment.trim();
  return comment.length > 0 ? comment : (entry.content.trim().split('\n')[0] ?? '').trim();
}

export function withBookDialog(
  books: readonly OwnLorebook[],
  bookId: string,
  show: boolean,
): readonly OwnLorebook[] {
  return books.map((book) => {
    if (book.id !== bookId) return book;
    if (!show) {
      const { dialog, ...rest } = book;
      void dialog;
      return rest;
    }
    return book.dialog === undefined ? { ...book, dialog: { place: DEFAULT_DIALOG_PLACE } } : book;
  });
}

export function toggledBookEntry(
  books: readonly OwnLorebook[],
  bookId: string,
  index: number,
): readonly OwnLorebook[] | null {
  const book = books.find((item) => item.id === bookId);
  if (book === undefined || index < 0 || index >= book.entries.length) return null;
  return books.map((item) =>
    item.id === bookId
      ? {
          ...item,
          entries: item.entries.map((entry, at) =>
            at === index ? { ...entry, enabled: !entry.enabled } : entry,
          ),
        }
      : item,
  );
}

export function placedBook(
  books: readonly OwnLorebook[],
  bookId: string,
  place: DialogPlace,
): readonly OwnLorebook[] {
  return books.map((book) =>
    book.id === bookId && book.dialog !== undefined ? { ...book, dialog: { place } } : book,
  );
}

export function movedBookDialog(
  books: readonly OwnLorebook[],
  bookId: string,
  targetId: string,
  before: boolean,
): readonly OwnLorebook[] {
  const moving = books.find((book) => book.id === bookId);
  const target = books.find((book) => book.id === targetId);
  if (moving === undefined || target?.dialog === undefined || bookId === targetId) return books;
  const placed = { ...moving, dialog: { place: target.dialog.place } };
  const rest = books.filter((book) => book.id !== bookId);
  const at = rest.findIndex((book) => book.id === targetId) + (before ? 0 : 1);
  return [...rest.slice(0, at), placed, ...rest.slice(at)];
}

const SHARED_DIALOG_PREFIX = 'shared:';

export function sharedDialogIdOf(dictionaryId: string): string {
  return `${SHARED_DIALOG_PREFIX}${dictionaryId}`;
}

export function sharedIdOf(dialogId: string): string | null {
  return dialogId.startsWith(SHARED_DIALOG_PREFIX)
    ? dialogId.slice(SHARED_DIALOG_PREFIX.length)
    : null;
}

export function withSharedDialog(
  dialogs: readonly SharedDialog[],
  dictionaryId: string,
  show: boolean,
): readonly SharedDialog[] {
  const rest = dialogs.filter((item) => item.id !== dictionaryId);
  if (!show) return rest;
  const current = dialogs.find((item) => item.id === dictionaryId);
  return current === undefined
    ? [...rest, { id: dictionaryId, place: DEFAULT_DIALOG_PLACE }]
    : dialogs;
}

export function placedShared(
  dialogs: readonly SharedDialog[],
  dictionaryId: string,
  place: DialogPlace,
): readonly SharedDialog[] {
  return dialogs.map((item) => (item.id === dictionaryId ? { ...item, place } : item));
}

export function parseSharedDialogs(raw: unknown): readonly SharedDialog[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const dialogs = raw.flatMap((item: unknown): SharedDialog[] => {
    if (!isRecord(item) || typeof item.id !== 'string' || seen.has(item.id)) return [];
    const place = DIALOG_PLACES.find((value) => value === item.place);
    if (place === undefined) return [];
    seen.add(item.id);
    return [{ id: item.id, place }];
  });
  return dialogs.length > 0 ? dialogs : undefined;
}
