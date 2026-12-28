import { cva } from 'class-variance-authority';
import { Square, SquareCheck } from 'lucide-react';

import { lorebookDictionary } from '@/chat/dictionary';
import {
  entryTitle,
  sharedIdOf,
  toggledBookEntry,
  withBookDialog,
  withSharedDialog,
} from '@/chat/outline';
import { ChoiceAreaDialog } from '@/components/llm/dialogs/ChoiceAreaDialog';
import { bookDragIdOf, bookItemOf } from '@/components/llm/workspace/chat-dialog-drag';
import { useLoreHits } from '@/hooks/chat/use-lore-hits';
import { useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';
import { useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

const rows = cva('flex min-h-0 overflow-y-auto p-1', {
  variants: { layout: { list: 'flex-col', wrap: 'flex-row flex-wrap gap-1.5' } },
});

const entryRow = cva('hover:bg-muted flex max-w-full items-center gap-2 text-left text-xs', {
  variants: {
    look: {
      row: 'w-full rounded-sm px-2 py-1',
      card: 'bg-background rounded-md border px-2.5 py-1.5 shadow-sm',
    },
    on: { true: 'text-foreground', false: 'text-muted-foreground' },
  },
});

const entryCheck = cva('size-3.5 shrink-0', {
  variants: {
    on: { true: 'fill-primary text-primary-foreground', false: 'text-muted-foreground' },
  },
});

const DIALOG_ID_PREFIX = 'chat-book-';

export function BookDialog({
  chatId,
  bookId,
  host,
  layout,
}: {
  readonly chatId: string;
  readonly bookId: string;
  readonly host: HTMLElement;
  readonly layout: 'list' | 'wrap';
}): React.ReactElement | null {
  const sharedId = sharedIdOf(bookId);
  const own = useChatStore((state) =>
    sharedId === null
      ? state.chats[chatId]?.lorebooks?.find((item) => item.id === bookId)
      : undefined,
  );
  const shared = useDictionariesStore((state) =>
    sharedId === null ? undefined : state.dictionaries[sharedId],
  );
  const book = own ?? shared;
  const hits = useLoreHits(chatId).get(
    sharedId ?? (own === undefined ? bookId : lorebookDictionary(own).id),
  );
  const narrow = useNarrowScreen();
  const item = bookItemOf(bookId);
  const name = book?.name ?? '';
  if (book === undefined) return null;
  const write = (next: ReturnType<typeof withBookDialog> | null): void => {
    if (next !== null) useChatStore.getState().update(chatId, { lorebooks: next });
  };
  const books = (): ReturnType<typeof withBookDialog> =>
    useChatStore.getState().chats[chatId]?.lorebooks ?? [];
  const onToggle = (index: number): void => {
    if (sharedId === null) {
      write(toggledBookEntry(books(), bookId, index));
      return;
    }
    useDictionariesStore.getState().update(sharedId, {
      entries: book.entries.map((entry, at) =>
        at === index ? { ...entry, enabled: !entry.enabled } : entry,
      ),
    });
  };
  const onClose = (): void => {
    if (narrow) {
      const { openBooks, setOpenBooks } = useChoiceDialogsStore.getState();
      setOpenBooks(
        chatId,
        (openBooks[chatId] ?? []).filter((id) => id !== bookId),
      );
      return;
    }
    if (sharedId === null) {
      write(withBookDialog(books(), bookId, false));
      return;
    }
    const dialogs = useChatStore.getState().chats[chatId]?.sharedDialogs ?? [];
    useChatStore.getState().update(chatId, {
      sharedDialogs: withSharedDialog(dialogs, sharedId, false),
    });
  };
  return (
    <ChoiceAreaDialog
      windowId={`${DIALOG_ID_PREFIX}${bookId}`}
      label={name}
      host={host}
      item={item}
      dragId={bookDragIdOf(bookId)}
      moveLabel={t('llm.choice.bookMove', { name })}
      heading={name}
      closeLabel={t('llm.choice.bookClose', { name })}
      onClose={onClose}
    >
      <div className={rows({ layout })}>
        {book.entries.map((entry, index) => {
          const label = entryTitle(entry);
          const Icon = entry.enabled ? SquareCheck : Square;
          return (
            <button
              key={`${String(index)}-${label}`}
              type="button"
              role="checkbox"
              aria-checked={entry.enabled}
              className={entryRow({
                look: layout === 'list' ? 'row' : 'card',
                on: entry.enabled && hits?.has(index) === true,
              })}
              title={t('llm.choice.stepToggle')}
              onClick={() => onToggle(index)}
            >
              <Icon className={entryCheck({ on: entry.enabled })} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </ChoiceAreaDialog>
  );
}
