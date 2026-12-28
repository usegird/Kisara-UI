import { cva } from 'class-variance-authority';

import { offeredChoicesOf } from '@/chat/choices';
import type { OfferedChoices } from '@/chat/types';
import { ChoiceCard } from '@/components/llm/choice/ChoiceCard';
import { fillInput } from '@/components/llm/choice/use-choices';
import { ChoiceAreaDialog } from '@/components/llm/dialogs/ChoiceAreaDialog';
import { OFFERED_DRAG_ID } from '@/components/llm/workspace/chat-dialog-drag';
import { useSendState } from '@/components/llm/workspace/use-send-state';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';

const rows = cva('flex min-h-0 overflow-y-auto p-1', {
  variants: { layout: { list: 'flex-col', wrap: 'flex-row flex-wrap gap-1.5' } },
});

const OFFERED_DIALOG_ID = 'chat-offered-choices';

export function OfferedChoicesDialog({
  chatId,
  host,
  layout,
  offered,
  onClose,
}: {
  readonly chatId: string;
  readonly host: HTMLElement;
  readonly layout: 'list' | 'wrap';
  readonly offered: OfferedChoices;
  readonly onClose: () => void;
}): React.ReactElement {
  const heading = t('llm.choice.offered');
  const ready = useSendState(chatId) === 'ready';
  const onChoose = (label: string): void => {
    if (!ready) {
      fillInput(chatId, label);
      return;
    }
    const store = useChatStore.getState();
    store.setDraft(chatId, label);
    store.send(chatId);
  };
  const question = offered.question?.trim() ?? '';
  return (
    <ChoiceAreaDialog
      windowId={OFFERED_DIALOG_ID}
      label={heading}
      host={host}
      item="offered"
      dragId={OFFERED_DRAG_ID}
      moveLabel={t('llm.choice.offeredMove')}
      heading={heading}
      closeLabel={t('llm.choice.offeredClose')}
      onClose={onClose}
    >
      {question.length === 0 ? null : (
        <p className="px-2 pt-1.5 text-xs [overflow-wrap:anywhere] whitespace-pre-wrap">
          {question}
        </p>
      )}
      <div className={rows({ layout })}>
        {offeredChoicesOf(offered).map((choice) => (
          <ChoiceCard
            key={choice.key}
            look={layout === 'list' ? 'row' : 'card'}
            label={choice.label}
            icon={choice.icon}
            description={choice.description}
            onClick={() => onChoose(choice.label)}
            onCopy={() => fillInput(chatId, choice.label)}
            copyLabel={t('llm.choice.copyToInput')}
          />
        ))}
      </div>
    </ChoiceAreaDialog>
  );
}
