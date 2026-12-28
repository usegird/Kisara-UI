import { cva } from 'class-variance-authority';
import { BookOpen } from 'lucide-react';

import { useDialogBooks } from '@/components/llm/choice/use-dialog-books';
import { useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { t } from '@/i18n';
import { selectOpenBooks, useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';

const toggle = cva(
  `text-muted-foreground hover:text-foreground hover:bg-background/60 inline-flex h-6 w-8 shrink-0
    items-center justify-center rounded-md`,
  { variants: { pressed: { true: 'bg-background/60 text-foreground', false: '' } } },
);

export function BooksOpenButton({
  chatId,
}: {
  readonly chatId: string;
}): React.ReactElement | null {
  const narrow = useNarrowScreen();
  const books = useDialogBooks(chatId);
  const open = useChoiceDialogsStore(selectOpenBooks(chatId));
  if (!narrow || books.length === 0) return null;
  const pressed = books.some((book) => open.includes(book.id));
  const onPress = (): void => {
    useChoiceDialogsStore
      .getState()
      .setOpenBooks(chatId, pressed ? [] : books.map((book) => book.id));
  };
  return (
    <button
      type="button"
      className={toggle({ pressed })}
      aria-label={t('llm.choice.booksOpen')}
      aria-pressed={pressed}
      title={t('llm.choice.booksOpen')}
      onClick={onPress}
    >
      <BookOpen className="size-4" aria-hidden />
    </button>
  );
}
