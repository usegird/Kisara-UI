import { cva } from 'class-variance-authority';
import { ListChecks } from 'lucide-react';

import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';

const toggle = cva(
  `text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-7 shrink-0
    items-center justify-center rounded-md disabled:opacity-50`,
  { variants: { pressed: { true: 'bg-muted text-foreground', false: '' } } },
);

export function ChoicesOpenButton({ chatId }: { readonly chatId: string }): React.ReactElement {
  const shown = useChatStore((state) => state.chats[chatId]?.choiceArea !== undefined);
  const onTemplates = (): void => {
    const store = useChatStore.getState();
    if (shown) {
      store.setChoiceArea(chatId, null);
      return;
    }
    store.setChoiceArea(chatId, 'open');
  };
  return (
    <div className="flex items-center">
      <button
        type="button"
        className={toggle({ pressed: shown })}
        aria-label={t('llm.choice.open')}
        aria-pressed={shown}
        title={t('llm.choice.open')}
        onClick={onTemplates}
      >
        <ListChecks className="size-4" aria-hidden />
      </button>
    </div>
  );
}
