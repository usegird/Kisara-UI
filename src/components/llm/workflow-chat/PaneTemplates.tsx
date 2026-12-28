import { PANE_TEMPLATES } from '@/chat/pane-templates';
import { ChoiceCard } from '@/components/llm/choice/ChoiceCard';
import { composerInputId } from '@/components/llm/workspace/composer-id';
import { t } from '@/i18n';
import { startPaneTemplate } from '@/store/chat/pane-template';
import { useChatStore } from '@/store/use-chat-store';

export interface PaneTemplatesProps {
  readonly tabId: string;
  readonly chatId: string;
}

export function PaneTemplates({ tabId, chatId }: PaneTemplatesProps): React.ReactElement | null {
  const sent = useChatStore(
    (state) => state.chats[chatId]?.messages.some((message) => message.role === 'user') ?? false,
  );
  if (sent) return null;
  return (
    <ul
      className="flex flex-wrap justify-center gap-2 px-4 pt-2"
      aria-label={t('llm.choice.templates')}
    >
      {PANE_TEMPLATES.map((template) => (
        <li key={template} className="min-w-0">
          <ChoiceCard
            look="card"
            icon="consult"
            label={t(`workflowChat.template.${template}.name`)}
            description={t(`workflowChat.template.${template}.hint`)}
            onClick={() => {
              startPaneTemplate(tabId, template);
              document.getElementById(composerInputId(chatId))?.focus();
            }}
          />
        </li>
      ))}
    </ul>
  );
}
