import { dialogControl } from '@/components/ui/dialog-control';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useChatPaneStore } from '@/store/use-chat-pane-store';
import { useSystemPromptsStore } from '@/store/use-system-prompts-store';

export function PaneSystemPrompt({ tabId }: { readonly tabId: string }): React.ReactElement {
  const templates = useSystemPromptsStore((state) => state.templates);
  const chosen = useChatPaneStore((state) => state.systemTemplates[tabId]);
  const current = chosen === undefined ? undefined : templates[chosen];
  const list = Object.values(templates).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <select
      className={cn(
        dialogControl({ kind: current === undefined ? 'choice' : 'field' }),
        'ml-auto h-6 max-w-56 min-w-0 text-right [text-align-last:right]',
      )}
      value={current?.id ?? ''}
      aria-label={t('workflowChat.systemPrompt.label')}
      title={
        list.length === 0
          ? t('workflowChat.systemPrompt.empty')
          : t('workflowChat.systemPrompt.hint')
      }
      onChange={(event) =>
        useChatPaneStore.getState().setSystemTemplate(tabId, event.target.value || null)
      }
    >
      <option value="" className="text-right">
        {t('workflowChat.systemPrompt.none')}
      </option>
      {list.map(({ id, name }) => (
        <option key={id} value={id} className="text-right">
          {name}
        </option>
      ))}
    </select>
  );
}
