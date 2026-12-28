import { useState } from 'react';

import { selectedCandidate } from '@/chat/edit';
import { SentContentLink, SentJson } from '@/components/llm/message/SentContentLink';
import { LOOKUP_SCOPES } from '@/graph/workflow-edit/scopes';
import { t } from '@/i18n';
import { isUnknownArray } from '@/lib/guards';
import { paneContentOf } from '@/store/chat/pane-preview';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSystemPromptsStore } from '@/store/use-system-prompts-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

export interface PaneSentContentProps {
  readonly tabId: string;
  readonly chatId: string;
}

export function PaneSentContent({ tabId, chatId }: PaneSentContentProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <SentContentLink
      label={t('workflowChat.sentContent.open')}
      title={t('workflowChat.sentContent.open')}
      open={open}
      onOpenChange={setOpen}
    >
      {open ? <SentSections tabId={tabId} chatId={chatId} /> : null}
    </SentContentLink>
  );
}

function SentSections({ tabId, chatId }: PaneSentContentProps): React.ReactElement {
  'use no memo';
  useChatPaneStore((state) => state.scopes[tabId]);
  useChatPaneStore((state) => state.editing[tabId]);
  useChatPaneStore((state) => state.systemTemplates[tabId]);
  useSystemPromptsStore((state) => state.templates);
  useSettingsStore((state) => state.llmParams);
  useChatStore((state) => state.drafts[chatId]);
  useChatStore((state) => state.draftAttachments[chatId]);
  useChatStore((state) => state.chats[chatId]?.messages.length);
  useChatStore((state) => {
    const last = state.chats[chatId]?.messages.at(-1);
    return last === undefined ? 0 : selectedCandidate(last)?.rounds?.length;
  });
  useWorkflowProposalStore((state) => state.proposals[tabId]);
  useGraphStore((state) => state.workflow);
  useAppValuesStore((state) => state.values);
  useDefinitionsStore((state) => state.definitions);

  const content = paneContentOf(tabId, chatId);
  const shown = LOOKUP_SCOPES.flatMap((scope) =>
    scope === 'values' || content[scope] === undefined ? [] : [{ scope, value: content[scope] }],
  );
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <SentHeading>{t('workflowChat.sentContent.request')}</SentHeading>
      <SentJson value={content.request} className="max-h-72" />
      <p className="text-muted-foreground px-2 pt-2 text-xs">
        {t('workflowChat.sentContent.onLookup')}
      </p>
      {shown.map(({ scope, value }) => (
        <section key={scope}>
          <SentHeading>{t(`workflowChat.sentContent.${scope}`)}</SentHeading>
          {isUnknownArray(value) && value.length === 0 ? (
            <p className="text-muted-foreground px-2 py-1 text-xs">
              {t(
                scope === 'models'
                  ? 'workflowChat.sentContent.noModels'
                  : 'workflowChat.sentContent.none',
              )}
            </p>
          ) : (
            <SentJson value={value} className="max-h-72" />
          )}
        </section>
      ))}
    </div>
  );
}

function SentHeading({ children }: { readonly children: React.ReactNode }): React.ReactElement {
  return <h3 className="px-2 pt-2 text-xs font-medium">{children}</h3>;
}
