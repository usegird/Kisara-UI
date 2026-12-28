import { cva } from 'class-variance-authority';
import { Minus, Plus } from 'lucide-react';

import { ChoiceCard } from '@/components/llm/choice/ChoiceCard';
import { useChoices } from '@/components/llm/choice/use-choices';
import { ChoiceAreaDialog } from '@/components/llm/dialogs/ChoiceAreaDialog';
import { CHOICE_DRAG_ID } from '@/components/llm/workspace/chat-dialog-drag';
import { DIALOG_ICON_CLASS } from '@/components/ui/dialog-header';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';

const rows = cva('flex min-h-0 overflow-y-auto p-1', {
  variants: { layout: { list: 'flex-col', wrap: 'flex-row flex-wrap gap-1.5' } },
});

const CHOICE_DIALOG_ID = 'chat-choices';

export function ChoiceDialog({
  chatId,
  host,
  layout,
}: {
  readonly chatId: string;
  readonly host: HTMLElement;
  readonly layout: 'list' | 'wrap';
}): React.ReactElement | null {
  const state = useChatStore((store) => store.chats[chatId]?.choiceArea ?? null);
  const choices = useChoices(chatId);
  if (state === null) return null;
  const folded = state === 'folded';
  const setArea = useChatStore.getState().setChoiceArea;
  const onClose = (): void => setArea(chatId, null);
  const onFold = (): void => setArea(chatId, folded ? 'open' : 'folded');
  const foldLabel = folded ? t('llm.choice.unfold') : t('llm.choice.fold');
  return (
    <ChoiceAreaDialog
      windowId={CHOICE_DIALOG_ID}
      label={t('llm.choice.templates')}
      host={host}
      item="choices"
      dragId={CHOICE_DRAG_ID}
      moveLabel={t('llm.choice.move')}
      heading={t('llm.choice.templates')}
      actions={
        <button
          type="button"
          className={DIALOG_ICON_CLASS}
          aria-label={foldLabel}
          aria-expanded={!folded}
          title={foldLabel}
          onClick={onFold}
        >
          {folded ? (
            <Plus className="size-4" aria-hidden />
          ) : (
            <Minus className="size-4" aria-hidden />
          )}
        </button>
      }
      closeLabel={t('llm.choice.close')}
      onClose={onClose}
    >
      {folded ? null : (
        <div className={rows({ layout })}>
          {choices.root.map((choice) => (
            <ChoiceCard
              key={choice.key}
              look={layout === 'list' ? 'row' : 'card'}
              label={choices.label(choice)}
              icon={choice.icon}
              description={choice.description}
              disabled={!choices.enabled(choice)}
              onClick={() => choices.run(choice)}
            />
          ))}
        </div>
      )}
    </ChoiceAreaDialog>
  );
}
