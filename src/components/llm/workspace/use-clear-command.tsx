import { useState } from 'react';

import { parseChatCommand } from '@/chat/commands';
import { BROWSER_PLACE } from '@/chat/types';
import { formatChangeResult } from '@/components/llm/chat-list/library-text';
import { notify } from '@/components/llm/chat-list/listed-chat';
import { PaneClearDialog } from '@/components/llm/workflow-chat/PaneClearDialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { t } from '@/i18n';
import { clearChat } from '@/store/chat/chat-library';
import { useChatStore } from '@/store/use-chat-store';

export function useClearCommand(chatId: string): {
  readonly request: () => boolean;
  readonly dialog: React.ReactNode;
} {
  const [open, setOpen] = useState(false);
  const name = useChatStore((state) => state.chats[chatId]?.name.trim() ?? '');
  const tabId = useChatStore((state) => state.chats[chatId]?.workflowTabId);
  const request = (): boolean => {
    const parsed = parseChatCommand(useChatStore.getState().drafts[chatId] ?? '');
    if (parsed?.command !== 'clear') return false;
    setOpen(true);
    return true;
  };
  const onConfirm = (): void => {
    setOpen(false);
    const store = useChatStore.getState();
    const place = store.places[chatId] ?? BROWSER_PLACE;
    store.setDraft(chatId, '');
    void clearChat(chatId, place).then((result) => notify(formatChangeResult(result)));
  };
  const dialog =
    tabId !== undefined ? (
      <PaneClearDialog tabId={tabId} open={open} onClose={() => setOpen(false)} />
    ) : (
      <ConfirmDialog
        open={open}
        title={t('llm.library.confirmClear.title')}
        description={t('llm.library.confirmClear.description', {
          name: name.length > 0 ? name : t('llm.chat.untitled'),
        })}
        confirmLabel={t('common.clearConfirm')}
        onConfirm={onConfirm}
        onCancel={() => setOpen(false)}
      />
    );
  return { request, dialog };
}
