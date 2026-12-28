import { MessagesSquare } from 'lucide-react';

import { isStreaming, selectedCandidate } from '@/chat/edit';
import type { SideColumnToggle } from '@/components/ui/side-column-kit';
import { t } from '@/i18n';
import { paneChatIdOf } from '@/store/chat/pane-chat';
import { useChatStore } from '@/store/use-chat-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useTabsStore } from '@/store/use-tabs-store';

const TONE_LABEL = {
  none: 'workflowChat.title',
  live: 'workflowChat.live',
  busy: 'workflowChat.busy',
} as const;

export function useChatPaneToggle(): SideColumnToggle {
  const open = useSidePanelStore((state) => state.chatOpen);
  const setChatOpen = useSidePanelStore((state) => state.setChatOpen);
  const tabId = useTabsStore((state) => state.activeId);
  const imageTab = useTabsStore((state) =>
    state.tabs.some((tab) => tab.id === state.activeId && tab.kind === 'image'),
  );
  const held = useChatStore((state) => {
    const chatId = paneChatIdOf(state.chats, tabId);
    const last = chatId === undefined ? undefined : state.chats[chatId]?.messages.at(-1);
    return last !== undefined && selectedCandidate(last)?.held === true;
  });
  const live = useChatStore((state) => {
    const chatId = paneChatIdOf(state.chats, tabId);
    const messages = chatId === undefined ? undefined : state.chats[chatId]?.messages;
    return messages?.some((message) => message.role === 'user') ?? false;
  });
  const busy = useChatStore((state) => {
    const chatId = paneChatIdOf(state.chats, tabId);
    const chat = chatId === undefined ? undefined : state.chats[chatId];
    return chat !== undefined && isStreaming(chat);
  });
  const talking = live ? 'live' : 'none';
  const tone = busy ? 'busy' : talking;
  return {
    label: t(held ? 'workflowChat.waiting' : TONE_LABEL[tone]),
    text: t('workflowChat.short'),
    hint: imageTab ? t('workflowChat.imageTab') : undefined,
    icon: <MessagesSquare className="size-4" aria-hidden />,
    pressed: open && !imageTab,
    disabled: imageTab,
    tone,
    marked: held,
    onPress: () => setChatOpen(!open),
  };
}
