import { TriangleAlert } from 'lucide-react';

import { selectedCandidate } from '@/chat/edit';
import { PaneSentContent } from '@/components/llm/workflow-chat/PaneSentContent';
import { PaneTokens } from '@/components/llm/workflow-chat/PaneTokens';
import { LOOKUP_SCOPES, type LookupScope } from '@/graph/workflow-edit/scopes';
import { t } from '@/i18n';
import { editsTab, scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore } from '@/store/use-chat-store';

export interface PaneScopesProps {
  readonly tabId: string;
  readonly chatId: string;
}

export function PaneScopes({ tabId, chatId }: PaneScopesProps): React.ReactElement {
  const allowed = useChatPaneStore((state) => scopesOfTab(state, tabId));
  const editing = useChatPaneStore((state) => editsTab(state, tabId));
  const { setScope, setEditing } = useChatPaneStore.getState();
  return (
    <fieldset
      className="shrink-0 border-t pt-1.5 pb-2 text-xs"
      aria-label={t('workflowChat.scopes.name')}
    >
      <div className="flex flex-wrap gap-x-3 gap-y-1 px-4">
        <label className="inline-flex items-center gap-1" title={t('workflowChat.tools.editHint')}>
          <input
            type="checkbox"
            checked={editing}
            onChange={(event) => setEditing(tabId, event.target.checked)}
          />
          {t('workflowChat.tools.edit')}
        </label>
        {LOOKUP_SCOPES.map((scope) => (
          <label
            key={scope}
            className="inline-flex items-center gap-1"
            title={t(`workflowChat.scopes.hint.${scope}`)}
          >
            <input
              type="checkbox"
              checked={allowed[scope]}
              onChange={(event) => setScope(tabId, scope, event.target.checked)}
            />
            {t(`workflowChat.scopes.${scope}`)}
            {allowed[scope] ? null : <WantedMark chatId={chatId} scope={scope} />}
          </label>
        ))}
        <PaneSentContent tabId={tabId} chatId={chatId} />
        <PaneTokens tabId={tabId} chatId={chatId} />
      </div>
    </fieldset>
  );
}

function WantedMark({
  chatId,
  scope,
}: {
  readonly chatId: string;
  readonly scope: LookupScope;
}): React.ReactElement | null {
  const wanted = useChatStore((state) => {
    const last = state.chats[chatId]?.messages.at(-1);
    const rounds = last === undefined ? undefined : selectedCandidate(last)?.rounds;
    return (
      rounds?.some((round) => round.calls.some((call) => call.report?.denied.includes(scope))) ??
      false
    );
  });
  if (!wanted) return null;
  return (
    <span title={t('workflowChat.scopes.wanted')}>
      <TriangleAlert className="text-destructive size-3.5" aria-hidden />
      <span className="sr-only">{t('workflowChat.scopes.wanted')}</span>
    </span>
  );
}
