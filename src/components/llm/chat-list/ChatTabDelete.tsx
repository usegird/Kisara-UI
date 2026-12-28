import { formatChangeResult } from '@/components/llm/chat-list/library-text';
import { notify } from '@/components/llm/chat-list/listed-chat';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContextMenuItem } from '@/components/ui/context-menu';
import { t } from '@/i18n';
import { deleteChat } from '@/store/chat/chat-library';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatStore } from '@/store/use-chat-store';
import { useTabsStore } from '@/store/use-tabs-store';

export function ChatTabDeleteItem({ tabId }: { readonly tabId: string }): React.ReactElement {
  const chatId = useTabsStore((state) => state.tabs.find((tab) => tab.id === tabId)?.chatId);
  return (
    <ContextMenuItem
      destructive
      disabled={chatId === undefined}
      onClick={() => {
        if (chatId !== undefined) useChatLibraryStore.getState().requestDelete(chatId);
      }}
    >
      {t('common.delete')}
    </ContextMenuItem>
  );
}

export function ChatTabDeleteDialog(): React.ReactElement {
  const chatId = useChatLibraryStore((state) => state.deleting);
  const name = useChatStore((state) =>
    chatId === null ? '' : (state.chats[chatId]?.name.trim() ?? ''),
  );
  const cancel = (): void => useChatLibraryStore.getState().requestDelete(null);
  const onConfirm = (): void => {
    cancel();
    if (chatId === null) return;
    void deleteChat(chatId).then((result) => notify(formatChangeResult(result)));
  };
  return (
    <ConfirmDialog
      open={chatId !== null}
      title={t('llm.library.confirmDelete.title')}
      description={t('llm.library.confirmDelete.description', {
        name: name.length > 0 ? name : t('llm.chat.untitled'),
      })}
      confirmLabel={t('common.deleteConfirm')}
      onConfirm={onConfirm}
      onCancel={cancel}
    />
  );
}
