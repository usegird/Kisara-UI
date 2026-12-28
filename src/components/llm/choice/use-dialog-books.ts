import { sharedDictionaryIdsOf } from '@/chat/chat-sources';
import type { DialogPlace } from '@/chat/lore';
import { dialogBooksOf, sharedDialogIdOf } from '@/chat/outline';
import { dialogPlaceOf } from '@/components/llm/workspace/chat-columns';
import { useChatStore } from '@/store/use-chat-store';
import { selectOpenBooks, useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';

export interface DialogBook {
  readonly id: string;
  readonly place: DialogPlace;
}

const BOOK_SEP = '\n';
const FIELD_SEP = '\u0000';

const NO_BOOKS: readonly DialogBook[] = [];

export function useDialogBooks(chatId: string): readonly DialogBook[] {
  const signature = useChatStore((state) => {
    const chat = state.chats[chatId];
    if (chat === undefined) return '';
    const shared = sharedDictionaryIdsOf(chat);
    return [
      ...dialogBooksOf(chat)
        .filter((book) => book.off !== true)
        .map((book) => `${book.id}${FIELD_SEP}${book.dialog?.place ?? ''}`),
      ...(chat.sharedDialogs ?? [])
        .filter((item) => shared.includes(item.id))
        .map((item) => `${sharedDialogIdOf(item.id)}${FIELD_SEP}${item.place}`),
    ].join(BOOK_SEP);
  });
  if (signature.length === 0) return NO_BOOKS;
  return signature.split(BOOK_SEP).flatMap((line) => {
    const [id = '', place = ''] = line.split(FIELD_SEP);
    return place === 'left' || place === 'right' || place === 'top' || place === 'aboveInput'
      ? [{ id, place }]
      : [];
  });
}

export function useShownDialogBooks(chatId: string, narrow: boolean): readonly DialogBook[] {
  const books = useDialogBooks(chatId);
  const open = useChoiceDialogsStore(selectOpenBooks(chatId));
  if (!narrow) return books;
  return books
    .filter((book) => open.includes(book.id))
    .map((book) => ({ id: book.id, place: dialogPlaceOf(book.place, narrow) }));
}
