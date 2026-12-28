import { selectedCandidate } from '@/chat/edit';
import { ChatMessageItem } from '@/components/llm/message/ChatMessageItem';
import { useChatLog } from '@/components/llm/workspace/use-chat-log';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { smallButton } from '@/components/ui/small-button';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

export function PaneLog({ chatId }: { readonly chatId: string }): React.ReactElement {
  const log = useChatLog(chatId);
  const { ids, shown, start, streaming, attachLog, attachTopMark, attachList, attachBottomMark } =
    log;
  return (
    <>
      <div
        ref={attachLog}
        className="min-h-0 flex-1 overflow-y-auto"
        role="log"
        aria-label={t('llm.chat.log')}
        aria-busy={streaming}
        onScroll={log.onLogScroll}
      >
        <div ref={attachTopMark} aria-hidden />
        <div ref={attachList} className="flex flex-col gap-4 px-4 pt-2 pb-3">
          {ids.length === 0 ? <EmptyNote /> : null}
          {shown.map((id, index) => (
            <ChatMessageItem
              key={id}
              chatId={chatId}
              messageId={id}
              last={start + index === ids.length - 1}
              canGenerate={log.sendable}
              canRollback={!streaming}
              onRollback={log.rollback}
              onFork={noFork}
            />
          ))}
          <HeldPrompt chatId={chatId} />
        </div>
        <div ref={attachBottomMark} aria-hidden />
      </div>
      <ConfirmDialog
        open={log.confirming}
        title={t('llm.chat.confirmRollback.title')}
        description={t('llm.chat.confirmRollback.description')}
        confirmLabel={t('llm.chat.rollback')}
        onConfirm={log.onRollbackConfirm}
        onCancel={log.onRollbackCancel}
      />
    </>
  );
}

function noFork(): void {
}

function EmptyNote(): React.ReactElement {
  return <p className="text-muted-foreground pt-4 text-sm">{t('workflowChat.intro')}</p>;
}

function HeldPrompt({ chatId }: { readonly chatId: string }): React.ReactElement | null {
  const held = useChatStore((state) => {
    const last = state.chats[chatId]?.messages.at(-1);
    return last !== undefined && selectedCandidate(last)?.held === true;
  });
  const count = useSettingsStore((state) => state.safeguards.llmToolRoundMax);
  if (!held) return null;
  return (
    <div className="rounded-md border px-3 py-2 text-sm" role="group">
      <p role="status">{t('workflowChat.held.text')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="bg-primary text-primary-foreground rounded-md px-2 py-1 text-xs"
          onClick={guardPress('pane-continue', () =>
            useChatStore.getState().continueRounds(chatId),
          )}
        >
          {t('workflowChat.held.go', { count })}
        </button>
        <button
          type="button"
          className={smallButton()}
          onClick={() => useChatStore.getState().endRounds(chatId)}
        >
          {t('workflowChat.held.end')}
        </button>
      </div>
    </div>
  );
}
