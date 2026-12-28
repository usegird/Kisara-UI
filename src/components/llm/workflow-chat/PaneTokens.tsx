import { cva } from 'class-variance-authority';

import { selectedCandidate } from '@/chat/edit';
import { estimateMessage } from '@/chat/tokens';
import { totalHoverOf } from '@/components/llm/side-panel/prompt-summary';
import { useInputLimit } from '@/hooks/chat/use-input-limit';
import { t } from '@/i18n';
import { paneTokensOf } from '@/store/chat/pane-preview';
import { scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useSystemPromptsStore } from '@/store/use-system-prompts-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

const tone = cva('text-muted-foreground tabular-nums', {
  variants: { over: { true: 'text-destructive', false: '' } },
});

export interface PaneTokensProps {
  readonly tabId: string;
  readonly chatId: string;
}

export function PaneTokens({ tabId, chatId }: PaneTokensProps): React.ReactElement {
  'use no memo';
  const { context, maxTokens, limit } = useInputLimit();
  useChatPaneStore((state) => scopesOfTab(state, tabId));
  useChatPaneStore((state) => state.editing[tabId]);
  useChatPaneStore((state) => state.systemTemplates[tabId]);
  useSystemPromptsStore((state) => state.templates);
  useWorkflowProposalStore((state) => state.proposals[tabId]);
  useWorkflowProposalStore((state) => state.decisions[tabId]);
  useGraphStore((state) => state.workflow);
  useDefinitionsStore((state) => state.definitions);
  useChatStore((state) => state.chats[chatId]?.messages.length);
  useChatStore((state) => {
    const last = state.chats[chatId]?.messages.at(-1);
    const candidate = last === undefined ? undefined : selectedCandidate(last);
    return `${candidate?.end.kind ?? ''}:${String(candidate?.rounds?.length ?? 0)}`;
  });
  const base = paneTokensOf(chatId);
  return (
    <TokenCount
      chatId={chatId}
      base={base}
      limit={context === null ? null : limit}
      hover={totalHoverOf(context, maxTokens)}
    />
  );
}

function TokenCount({
  chatId,
  base,
  limit,
  hover,
}: {
  readonly chatId: string;
  readonly base: number;
  readonly limit: number | null;
  readonly hover: string;
}): React.ReactElement {
  const draft = useChatStore((state) => estimateMessage(state.drafts[chatId] ?? ''));
  const count = base + draft;
  return (
    <span className={tone({ over: limit !== null && count > limit })} title={hover}>
      {limit === null
        ? t('workflowChat.tokens.noLimit', { count })
        : t('workflowChat.tokens.ofLimit', { count, limit })}
    </span>
  );
}
