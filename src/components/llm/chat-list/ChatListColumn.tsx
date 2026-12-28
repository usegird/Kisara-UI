import { cva } from 'class-variance-authority';
import { FileUp, MessageSquarePlus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { arrangeChats, chatHead, type ChatPeriod } from '@/chat/meta';
import { BROWSER_PLACE, comfyUrlOf, inBrowser, type ChatPlace } from '@/chat/types';
import { pickChatFile } from '@/components/llm/chat-list/chat-file-picker';
import { chatRow } from '@/components/llm/chat-list/chat-row-style';
import { ChatRow } from '@/components/llm/chat-list/ChatRow';
import { ChatSearchField, ChatSearchResults } from '@/components/llm/chat-list/ChatSearch';
import { formatChangeResult, formatOpenResult } from '@/components/llm/chat-list/library-text';
import { chatNameOf, notify, type ListedChat } from '@/components/llm/chat-list/listed-chat';
import { StaleBackupRow } from '@/components/llm/chat-list/StaleBackupRow';
import { ColumnDivider } from '@/components/ui/column-divider';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { NAV_TOGGLE_MARK } from '@/components/ui/nav-toggle';
import { PinButton } from '@/components/ui/pin-button';
import { useChatListDrawerOnly } from '@/hooks/ui/use-narrow-screen';
import { useOutsideDismiss } from '@/hooks/ui/use-outside-dismiss';
import { t, type MessageKey } from '@/i18n';
import {
  deleteChat,
  listBrowserChats,
  openChat,
  startNewChatHere,
} from '@/store/chat/chat-library';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatSearchStore } from '@/store/use-chat-search-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

const PERIOD_LABEL: Readonly<Record<ChatPeriod, MessageKey>> = {
  today: 'llm.library.today',
  yesterday: 'llm.library.yesterday',
  week: 'llm.library.week',
  older: 'llm.library.older',
};

const sidebar = cva('bg-background flex flex-row pt-column-top pb-column-bottom pl-column-gutter', {
  variants: {
    floating: {
      true: `animate-in slide-in-from-left absolute max-w-[calc(100vw-3rem)]
        inset-y-0 left-0 z-30 shadow-lg
        animation-duration-150 motion-reduce:animate-none`,
      false: 'shrink-0',
    },
  },
});

const SEP = '\u0000';

function useOpenChats(): readonly ListedChat[] {
  const signature = useChatStore((state) =>
    Object.entries(state.chats)
      .filter(([, chat]) => chat.messages.length > 0 && chat.workflowTabId === undefined)
      .map(([id, chat]) => {
        const place = state.places[id] ?? BROWSER_PLACE;
        const fields = [id, chat.name, chatHead(chat), String(chat.updatedAt)];
        return [...fields, place.kind, comfyUrlOf(place) ?? '', chat.forkedFrom ?? ''].join(SEP);
      })
      .join('\n'),
  );
  if (signature.length === 0) return [];
  return signature.split('\n').map((line) => {
    const [id = '', name = '', head = '', updatedAt = '0', kind = '', url = '', from = ''] =
      line.split(SEP);
    const place: ChatPlace =
      kind === 'comfy' || kind === 'both' ? { kind, baseUrl: url } : BROWSER_PLACE;
    const forkedFrom = from === '' ? undefined : from;
    const times = { createdAt: 0, updatedAt: Number(updatedAt) };
    return { id, name, head, size: 0, ...times, forkedFrom, place };
  });
}

function useListedChats(): readonly ListedChat[] {
  const revision = useChatLibraryStore((state) => state.revision);
  const [stored, setStored] = useState<readonly ListedChat[]>([]);
  const open = useOpenChats();

  useEffect(() => {
    let alive = true;
    void listBrowserChats().then(
      (items) => {
        if (alive) setStored(items);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [revision]);

  const merged = new Map<string, ListedChat>();
  for (const item of stored) merged.set(item.id, item);
  for (const item of open) merged.set(item.id, { ...merged.get(item.id), ...item });
  return [...merged.values()].filter((item) => inBrowser(item.place));
}

export interface ChatListColumnProps {
  readonly activeChatId: string;
}

export function ChatListColumn({ activeChatId }: ChatListColumnProps): React.ReactElement {
  const unpinned = useSettingsStore((state) => state.chatSidebarCollapsed);
  const drawerOnly = useChatListDrawerOnly();
  const collapsed = unpinned || drawerOnly;
  const setCollapsed = useSettingsStore((state) => state.setChatSidebarCollapsed);
  const width = useSettingsStore((state) => state.chatSidebarWidth);
  const resizeSidebar = useSettingsStore((state) => state.resizeChatSidebar);
  const drawer = useChatLibraryStore((state) => state.drawerOpen);
  const setDrawer = useChatLibraryStore((state) => state.setDrawerOpen);
  const dismiss = useOutsideDismiss({
    open: drawer,
    onDismiss: () => setDrawer(false),
    escapeInside: false,
    ignore: `[${NAV_TOGGLE_MARK}]`,
  });

  const shown = !collapsed || drawer;
  return (
    <div className="relative flex shrink-0" {...dismiss}>
      {shown ? (
        <nav
          aria-label={t('llm.sidebar.label')}
          className={sidebar({ floating: collapsed })}
          style={{ width }}
        >
          <ChatList
            activeChatId={activeChatId}
            onChosen={() => setDrawer(false)}
            pin={
              drawerOnly ? null : (
                <PinButton
                  pinned={!collapsed}
                  onToggle={() => {
                    setDrawer(false);
                    setCollapsed(!collapsed);
                  }}
                />
              )
            }
          />
          <ColumnDivider
            column="chatList"
            label={t('llm.sidebar.label')}
            width={width}
            onResize={(_, delta) => resizeSidebar(delta)}
          />
        </nav>
      ) : null}
    </div>
  );
}

function ChatList({
  activeChatId,
  onChosen,
  pin,
}: {
  readonly activeChatId: string;
  readonly onChosen: () => void;
  readonly pin: React.ReactNode;
}): React.ReactElement {
  const items = useListedChats();
  const [now] = useState(() => Date.now());
  const [deleting, setDeleting] = useState<ListedChat | null>(null);
  const groups = arrangeChats(items, 'recent', now);
  const searching = useChatSearchStore((state) => state.query !== '');
  const ordered = groups.flatMap((group) => group.items.map((row) => row.item));

  const open = (item: ListedChat, here: boolean): void => {
    onChosen();
    void openChat(item.id, item.place, { here }).then((result) => {
      if (result !== 'opened') useChatSearchStore.getState().setTarget(null);
      notify(formatOpenResult(result));
    });
  };

  const openHit = (item: ListedChat, messageId: string | null): void => {
    useChatSearchStore
      .getState()
      .setTarget(messageId === null ? null : { chatId: item.id, messageId });
    open(item, true);
  };

  return (
    <div className="bg-pane mr-1 flex min-h-0 min-w-0 flex-1 flex-col rounded-md">
      <div className="p-1">
        <button
          type="button"
          className={chatRow({ active: false })}
          onClick={() => {
            onChosen();
            startNewChatHere();
          }}
        >
          <MessageSquarePlus className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{t('llm.sidebar.newChat')}</span>
        </button>
        <button
          type="button"
          className={chatRow({ active: false })}
          title={t('llm.sidebar.openFileTitle')}
          onClick={() => {
            onChosen();
            pickChatFile();
          }}
        >
          <FileUp className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{t('llm.sidebar.openFile')}</span>
        </button>
        <StaleBackupRow onChosen={onChosen} />
      </div>
      <ChatSearchField chats={ordered} />
      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        {searching ? (
          <ChatSearchResults chats={ordered} activeChatId={activeChatId} onOpen={openHit} />
        ) : null}
        {!searching && items.length === 0 ? (
          <p className="text-muted-foreground px-2 py-4 text-xs">{t('llm.sidebar.empty')}</p>
        ) : null}
        {(searching ? [] : groups).map((group) => (
          <section key={group.period ?? 'all'} className="pb-2">
            {group.period === null ? null : (
              <h3 className="text-muted-foreground px-2 py-1 text-xs">
                {t(PERIOD_LABEL[group.period])}
              </h3>
            )}
            <ul>
              {group.items.map(({ item, depth }) => (
                <li key={item.id} aria-level={depth + 1}>
                  <ChatRow
                    item={item}
                    depth={depth}
                    active={item.id === activeChatId}
                    onOpen={() => open(item, true)}
                    onOpenTab={() => open(item, false)}
                    onDelete={() => setDeleting(item)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="flex items-center justify-end px-1 pb-1">{pin}</div>
      <ConfirmDialog
        open={deleting !== null}
        title={t('llm.library.confirmDelete.title')}
        description={t('llm.library.confirmDelete.description', {
          name: deleting === null ? '' : chatNameOf(deleting),
        })}
        confirmLabel={t('common.deleteConfirm')}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target === null) return;
          void deleteChat(target.id).then((result) => notify(formatChangeResult(result)));
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
