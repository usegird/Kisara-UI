import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';

export function PurgeMarker({
  chatId,
  messageId,
}: {
  readonly chatId: string;
  readonly messageId: string;
}): React.ReactElement | null {
  const marked = useChatStore((state) => state.chats[chatId]?.purgedUpTo === messageId);
  if (!marked) return null;
  return (
    <div
      className="text-muted-foreground my-2 flex items-center gap-2 text-xs"
      role="separator"
      aria-label={t('llm.command.purged')}
    >
      <span className="h-px flex-1 bg-current opacity-30" aria-hidden />
      <span>{t('llm.command.purged')}</span>
      <button
        type="button"
        className="hover:text-foreground underline underline-offset-2"
        onClick={() => useChatStore.getState().unpurge(chatId)}
      >
        {t('llm.command.unpurge')}
      </button>
      <span className="h-px flex-1 bg-current opacity-30" aria-hidden />
    </div>
  );
}
