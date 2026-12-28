import { cva } from 'class-variance-authority';

import { formatChangeResult } from '@/components/llm/chat-list/library-text';
import { ChoiceStartCards } from '@/components/llm/choice/ChoiceStartCards';
import { LlmBudgetDialog } from '@/components/llm/dialogs/LlmBudgetDialog';
import { LlmConnectDialog } from '@/components/llm/dialogs/LlmConnectDialog';
import { ChatMessageItem } from '@/components/llm/message/ChatMessageItem';
import { CommandNotes, SummaryRunningNote } from '@/components/llm/message/CommandNotes';
import { MemoryStateNote } from '@/components/llm/message/MemoryNotes';
import { useChatViewerSync } from '@/components/llm/workspace/chat-viewer';
import { ChatComposer } from '@/components/llm/workspace/ChatComposer';
import { ChatImageLayout } from '@/components/llm/workspace/ChatImageLayout';
import { ChatPendingNotice } from '@/components/llm/workspace/ChatSaveNotice';
import { useChatLog } from '@/components/llm/workspace/use-chat-log';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { toastError } from '@/components/ui/toast-manager';
import { useLlmConnectPrompt } from '@/hooks/chat/use-llm-offline';
import { useWorkflowToolsLoad } from '@/hooks/chat/use-workflow-tools-load';
import { t } from '@/i18n';
import { forkChat } from '@/store/chat/chat-library';
import { useChatStore } from '@/store/use-chat-store';

const logArea = cva('min-h-0 pr-(--chat-pad-r) pl-(--chat-pad-l)', {
  variants: {
    stage: {
      empty: 'flex flex-[1_1_auto] flex-col justify-end overflow-hidden',
      intro: 'flex flex-[1_1_auto] flex-col overflow-y-auto',
      talk: 'flex-1 overflow-y-auto [container-type:size]',
    },
  },
});
const logList = cva('mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pt-2 pb-[19px]', {
  variants: { intro: { true: 'mt-auto', false: '' } },
});
const startCards = cva('', { variants: { followed: { true: 'mb-[13px]', false: '' } } });
const EMPTY_TEXT = 'text-muted-foreground pb-2 text-center text-sm';

export interface ChatWorkspaceProps {
  readonly chatId: string;
}

export function ChatWorkspace({ chatId }: ChatWorkspaceProps): React.ReactElement {
  useWorkflowToolsLoad();
  useChatViewerSync(chatId);
  const loaded = useChatStore((state) => state.chats[chatId] !== undefined);
  const pending = useChatStore((state) => state.pending[chatId]);
  const { requested, onClose: onConnectClose } = useLlmConnectPrompt();
  return (
    <ErrorBoundary label={t('llm.chat.boundary')} resetKey={chatId}>
      {!loaded ? (
        <ChatPendingNotice chatId={chatId} pending={pending} />
      ) : (
        <>
          <ChatBody chatId={chatId} />
          <LlmConnectDialog open={requested} onClose={onConnectClose} />
        </>
      )}
      <LlmBudgetDialog />
    </ErrorBoundary>
  );
}

function ChatBody({ chatId }: { readonly chatId: string }): React.ReactElement {
  const {
    ids,
    shown,
    start,
    sendable,
    streaming,
    confirming,
    rollback,
    onRollbackConfirm,
    onRollbackCancel,
    onLogScroll,
    attachLog,
    attachList,
    attachTopMark,
    attachBottomMark,
  } = useChatLog(chatId);
  const started = useChatStore(
    (state) => state.chats[chatId]?.messages.some((message) => message.role === 'user') ?? false,
  );
  const stage = stageOf(ids.length, started);

  const fork = (messageId: string): void => {
    void forkChat(chatId, messageId).then((result) => {
      const text = formatChangeResult(result);
      if (text !== null) toastError(text);
    });
  };

  return (
    <>
      <ChatImageLayout
        chatId={chatId}
        log={
          <div
            ref={attachLog}
            className={logArea({ stage })}
            role="log"
            aria-label={t('llm.chat.log')}
            aria-busy={streaming}
            onScroll={onLogScroll}
          >
            <div ref={attachTopMark} aria-hidden />
            <div ref={attachList} className={logList({ intro: stage === 'intro' })}>
              {stage === 'talk' ? null : (
                <>
                  <h2 className="mb-[13px] text-center text-4xl font-semibold">
                    {t('llm.chat.hello')}
                  </h2>
                  <p className={EMPTY_TEXT}>{t('llm.chat.empty')}</p>
                  <div className={startCards({ followed: shown.length > 0 })}>
                    <ChoiceStartCards chatId={chatId} />
                  </div>
                </>
              )}
              {start === 0 ? <CommandNotes chatId={chatId} afterId={null} /> : null}
              {shown.map((id, index) => (
                <ChatMessageItem
                  key={id}
                  chatId={chatId}
                  messageId={id}
                  last={start + index === ids.length - 1}
                  canGenerate={sendable}
                  canRollback={!streaming}
                  onRollback={rollback}
                  onFork={fork}
                  beforeSend={stage !== 'talk'}
                />
              ))}
              <SummaryRunningNote chatId={chatId} />
              <MemoryStateNote chatId={chatId} />
            </div>
            <div ref={attachBottomMark} aria-hidden />
          </div>
        }
        composer={<ChatComposer chatId={chatId} />}
        after={stage === 'talk' ? null : <div className="flex-1" aria-hidden />}
      />

      <ConfirmDialog
        open={confirming}
        title={t('llm.chat.confirmRollback.title')}
        description={t('llm.chat.confirmRollback.description')}
        confirmLabel={t('llm.chat.rollback')}
        onConfirm={onRollbackConfirm}
        onCancel={onRollbackCancel}
      />
    </>
  );
}

function stageOf(count: number, started: boolean): 'empty' | 'intro' | 'talk' {
  if (count === 0) return 'empty';
  return started ? 'talk' : 'intro';
}
