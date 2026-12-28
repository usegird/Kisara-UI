import { chatLorebooks } from '@/chat/chat-sources';
import { importedBookName } from '@/chat/reserved-book';
import { useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

export function promoteLorebook(chatId: string, bookId: string): void {
  const chat = useChatStore.getState().chats[chatId];
  const book =
    chat === undefined ? undefined : chatLorebooks(chat).find((item) => item.id === bookId);
  if (chat === undefined || book === undefined) return;
  const dictionaries = useDictionariesStore.getState();
  const { dictionary, added } = dictionaries.adopt(
    importedBookName(book.name) || (chat.presetName ?? ''),
    book.entries,
  );
  if (added && book.scanDepth !== undefined) {
    dictionaries.update(dictionary.id, { scanDepth: book.scanDepth });
  }
  const shared = chat.sharedDictionaryIds ?? [];
  useChatStore.getState().update(chatId, {
    lorebooks: chatLorebooks(chat).filter((item) => item.id !== bookId),
    sharedDictionaryIds: shared.includes(dictionary.id) ? shared : [...shared, dictionary.id],
  });
}
