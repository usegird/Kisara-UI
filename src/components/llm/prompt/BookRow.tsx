import { AppWindow, Pencil } from 'lucide-react';

import type { OwnLorebook } from '@/chat/lore';
import { dialogToggle } from '@/components/llm/prompt/book-row-style';
import { SMALL_ICON_BUTTON } from '@/components/ui/small-button';
import { t } from '@/i18n';

export function BookRow({
  book,
  name,
  onEnable,
  onDialog,
  onEdit,
}: {
  readonly book: OwnLorebook;
  readonly name: string;
  readonly onEnable: (enabled: boolean) => void;
  readonly onDialog: () => void;
  readonly onEdit: () => void;
}): React.ReactElement {
  const shown = book.dialog !== undefined;
  return (
    <div className="flex items-start gap-1 px-1">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={book.off !== true}
        aria-label={t('llm.prompt.card.loreEnable', { name })}
        onChange={(event) => onEnable(event.target.checked)}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate">{name}</p>
        <p className="text-muted-foreground truncate">
          {t('llm.extension.dictionary.entries', { count: book.entries.length })}
        </p>
      </div>
      {book.off === true ? null : (
        <button
          type="button"
          className={dialogToggle({ pressed: shown })}
          aria-label={t('llm.extension.dictionary.dialog', { name })}
          aria-pressed={shown}
          title={t('llm.extension.dictionary.dialog', { name })}
          onClick={onDialog}
        >
          <AppWindow className="size-3.5" aria-hidden />
        </button>
      )}
      <button
        type="button"
        className={SMALL_ICON_BUTTON}
        aria-label={t('llm.extension.dictionary.view', { name })}
        title={t('llm.extension.dictionary.view', { name })}
        onClick={onEdit}
      >
        <Pencil className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
