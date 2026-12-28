import { useEffect } from 'react';

import { chatBytes } from '@/chat/size';
import { t } from '@/i18n';
import { formatMegabytes } from '@/lib/file-size';
import { guardPress } from '@/lib/press-guard';
import { retryComfyChat } from '@/store/persist/chat-restore';
import { ensurePersisted } from '@/store/persist/storage-estimate';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { chatSizeLevelOf, useChatStore, type ChatPending } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

export function ChatSaveNotice({ chatId }: { readonly chatId: string }): React.ReactElement | null {
  const saveState = useChatStore((state) => state.saveStates[chatId]);
  const nearFull = useChatStore((state) => state.nearFull);
  const hasMessages = useChatStore((state) => (state.chats[chatId]?.messages.length ?? 0) > 0);
  const maxMegabytes = useSettingsStore((state) => state.chatMaxMegabytes);
  const sizeLevel = useChatStore((state) => chatSizeLevelOf(state, chatId, maxMegabytes));
  const sizeText = useChatStore((state) => {
    const chat = state.chats[chatId];
    if (chat === undefined || chatSizeLevelOf(state, chatId, maxMegabytes) !== 'near') return '';
    return formatMegabytes(chatBytes(chat));
  });

  useEffect(() => {
    if (hasMessages) void ensurePersisted();
  }, [hasMessages]);

  if (saveState === 'full') {
    return (
      <div
        role="alert"
        className="border-destructive/40 bg-destructive/10 text-destructive flex flex-wrap
          items-center gap-2 rounded-md border px-3 py-2 text-xs"
      >
        <span className="min-w-0 flex-1">{t('llm.save.fullBrowser')}</span>
        <button
          type="button"
          className="border-destructive/40 hover:bg-destructive/15 rounded border px-2 py-0.5"
          onClick={() => useChatLibraryStore.getState().openList()}
        >
          {t('llm.save.tidy')}
        </button>
      </div>
    );
  }
  if (saveState === 'unsaved') {
    return (
      <p role="status" className="text-destructive text-xs">
        {t('llm.save.unsavedBrowser')}
      </p>
    );
  }
  if (sizeLevel === 'full') {
    return (
      <p
        role="alert"
        className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3
          py-2 text-xs"
      >
        {t('llm.limits.full', { max: maxMegabytes })}
      </p>
    );
  }
  if (sizeLevel === 'near') {
    return (
      <p role="status" className="text-muted-foreground text-xs">
        {t('llm.limits.near', { size: sizeText, max: maxMegabytes })}
      </p>
    );
  }
  if (nearFull) {
    return (
      <p role="status" className="text-muted-foreground text-xs">
        {t('llm.save.nearFull')}
      </p>
    );
  }
  return null;
}

export function ChatPendingNotice({
  chatId,
  pending,
}: {
  readonly chatId: string;
  readonly pending: ChatPending | undefined;
}): React.ReactElement {
  const text = pendingTextOf(pending);
  const failed = pending?.kind === 'waiting' && pending.reason !== undefined;
  return (
    <div
      role="status"
      className="text-muted-foreground mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-16
        text-center text-sm"
    >
      <p>{text}</p>
      {failed ? (
        <button
          type="button"
          className="border-input hover:bg-muted rounded-md border px-3 py-1 text-xs
            focus-visible:outline-2"
          onClick={guardPress('chat-reread', () => void retryComfyChat(chatId))}
        >
          {t('llm.save.reread')}
        </button>
      ) : null}
    </div>
  );
}

function pendingTextOf(pending: ChatPending | undefined): string {
  if (pending === undefined) return t('common.loading');
  switch (pending.kind) {
    case 'loading':
      return t('common.loading');
    case 'waiting':
      return pending.reason === undefined
        ? t('llm.save.waitingComfy', { url: pending.baseUrl })
        : t('llm.save.comfyReadFailed', { url: pending.baseUrl, error: pending.reason });
    case 'elsewhere':
      return t('llm.library.openElsewhere');
    case 'broken':
      return t('llm.library.broken');
    case 'failed':
      return t('llm.library.loadFailed');
    default:
      return t('llm.library.missing');
  }
}
