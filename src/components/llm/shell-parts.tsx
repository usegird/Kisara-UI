import { openChatFile } from '@/components/llm/chat-list/chat-file-picker';
import type { ChatListColumnProps } from '@/components/llm/chat-list/ChatListColumn';
import { ChatTabDeleteDialog, ChatTabDeleteItem } from '@/components/llm/chat-list/ChatTabDelete';
import type { ChatSidePanelProps } from '@/components/llm/side-panel/ChatSidePanel';
import type { ChatWorkspaceProps } from '@/components/llm/workspace/ChatWorkspace';
import { lazyPart } from '@/components/ui/lazy-part';
import { NavToggle } from '@/components/ui/nav-toggle';
import type { ShellContext, ShellKind, ShellParts } from '@/components/ui/shell-parts';
import { useChatListDrawerOnly, useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { t } from '@/i18n';
import { openCardFile } from '@/store/chat/preset-import';
import { CHAT_AREA_MIN_WIDTH } from '@/store/settings-fields/chat-image';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useStorageDialogStore } from '@/store/use-storage-dialog-store';
import { useTabsStore } from '@/store/use-tabs-store';

const ChatWorkspace = lazyPart<ChatWorkspaceProps>(
  'app.lazy.chat',
  () => import('@/components/llm/workspace/ChatWorkspace').then((m) => m.ChatWorkspace),
  () => null,
);
const ChatSidePanel = lazyPart<ChatSidePanelProps>(
  'app.lazy.chatSettings',
  () => import('@/components/llm/side-panel/ChatSidePanel').then((m) => m.ChatSidePanel),
  () => null,
);
const StorageDialogHost = lazyPart<object>(
  'app.lazy.storage',
  () => import('@/components/llm/dialogs/StorageDialogHost').then((m) => m.StorageDialogHost),
  () => null,
);
const ChatListColumn = lazyPart<ChatListColumnProps>(
  'app.lazy.chatList',
  () => import('@/components/llm/chat-list/ChatListColumn').then((m) => m.ChatListColumn),
  () => null,
);

const WorkflowChatHost = lazyPart<object>(
  'workflowChat.name',
  () => import('@/components/llm/workflow-chat/WorkflowChatHost').then((m) => m.WorkflowChatHost),
  () => null,
);

export const chatShell: ShellKind = { useParts: useChatShellParts, openFile: openChatOrCard };

async function openChatOrCard(file: File): Promise<boolean> {
  return (await openCardFile(file)) || (await openChatFile(file));
}

function useChatShellParts({ anchors }: ShellContext): ShellParts {
  const chatId = useTabsStore(
    (state) => state.tabs.find((tab) => tab.id === state.activeId && tab.kind === 'chat')?.chatId,
  );
  const chatListShown = useChatLibraryStore((state) => state.drawerOpen);
  const drawerOnly = useChatListDrawerOnly();
  const chatListPinned = useSettingsStore((state) => !state.chatSidebarCollapsed) && !drawerOnly;
  const narrow = useNarrowScreen();
  const storageUsed = useStorageDialogStore((state) => state.used);
  const chatPaneUsed = useSidePanelStore((state) => state.chatUsed);
  const attachChatArea = anchors.register('chat');

  return {
    active: chatId !== undefined,
    dock: 'right',
    navToggle: (
      <NavToggle
        label={t('llm.sidebar.list')}
        expanded={chatListShown || chatListPinned}
        onToggle={useChatLibraryStore.getState().toggleList}
      />
    ),
    tabMenu: null,
    tabCloseMenu: (tabId) => <ChatTabDeleteItem tabId={tabId} />,
    onRename: (next) => {
      if (chatId !== undefined) useChatStore.getState().update(chatId, { name: next });
    },
    workspace:
      chatId === undefined ? null : (
        <div className="llm-tone flex h-full min-h-0">
          <ChatListColumn activeChatId={chatId} />
          <div
            ref={attachChatArea}
            className="relative h-full min-w-0 flex-1 overflow-x-clip"
            style={narrow ? undefined : { minWidth: CHAT_AREA_MIN_WIDTH }}
          >
            <ChatWorkspace key={chatId} chatId={chatId} />
          </div>
        </div>
      ),
    side:
      chatId === undefined ? null : (
        <div className="llm-tone contents">
          <ChatSidePanel chatId={chatId} />
        </div>
      ),
    overlay: null,
    overlayOnOthers: chatPaneUsed ? <WorkflowChatHost /> : null,
    header: null,
    background: null,
    toasts: null,
    dialogs: <ChatTabDeleteDialog />,
    windows: storageUsed ? <StorageDialogHost /> : null,
  };
}
