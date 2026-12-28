import type { StateCreator } from 'zustand';

import { BROWSER_PLACE } from '@/chat/types';
import { CHAT_LIST_DRAWER_QUERY, matchesMedia } from '@/lib/media-query';
import {
  applySnapshot,
  createTabAdder,
  EMPTY_SNAPSHOT,
  newComfyUrlOf,
  nextId,
  tabPlace,
  withNewTab,
} from '@/store/slices/tabs-kit';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatStore } from '@/store/use-chat-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useSettingsStore } from '@/store/use-settings-store';
import type { Tab, TabsState } from '@/store/use-tabs-store';

type TabsChatActions = Pick<
  TabsState,
  | 'addChatTab'
  | 'keepChatTab'
  | 'openChatTab'
  | 'openExistingChat'
  | 'replaceChat'
  | 'setTabChat'
  | 'setChatPlace'
>;

function offerChatList(): void {
  if (!useSettingsStore.getState().chatSidebarCollapsed) return;
  if (matchesMedia(CHAT_LIST_DRAWER_QUERY)) return;
  useChatLibraryStore.getState().setDrawerOpen(true);
}

function withChatInPlace(tabs: readonly Tab[], tab: Tab): readonly Tab[] {
  if (!useSettingsStore.getState().chatTabsFirst) {
    return tabs.map((item) => (item.id === tab.id ? tab : item));
  }
  return withNewTab(
    tabs.filter((item) => item.id !== tab.id),
    tab,
  );
}

export const createTabsChatSlice: StateCreator<TabsState, [], [], TabsChatActions> = (set, get) => {
  const addTabOf = createTabAdder({ set, get });
  return {
    addChatTab: (chatId) => {
      const id = chatId ?? useChatStore.getState().add();
      const tabId = addTabOf('chat', EMPTY_SNAPSHOT, id);
      const place = useChatStore.getState().places[id];
      if (place !== undefined) get().setChatPlace(id, place);
      if (chatId === undefined) offerChatList();
      return tabId;
    },

    keepChatTab: () => {
      const { tabs, snapshots } = get();
      if (tabs.some((tab) => tab.kind === 'chat')) return;
      const chatId = useChatStore.getState().add();
      const id = nextId();
      set({
        tabs: [{ id, kind: 'chat', chatId, ...newComfyUrlOf('chat') }, ...tabs],
        snapshots: { ...snapshots, [id]: EMPTY_SNAPSHOT },
      });
      const place = useChatStore.getState().places[chatId];
      if (place !== undefined) get().setChatPlace(chatId, place);
    },

    openChatTab: (init) => {
      if (init !== undefined) useSettingsStore.getState().setLlmTarget(init);
      return get().openExistingChat(useChatStore.getState().add());
    },

    openExistingChat: (chatId, place = useChatStore.getState().places[chatId] ?? BROWSER_PLACE) => {
      const { activeId, tabs } = get();
      const open = tabs.find((tab) => tab.chatId === chatId);
      if (open !== undefined) {
        get().selectTab(open.id);
        return open.id;
      }
      const active = tabs.find((tab) => tab.id === activeId);
      if (active?.kind !== 'workflow' || useGraphStore.getState().workflow !== null) {
        const id = addTabOf('chat', EMPTY_SNAPSHOT, chatId);
        get().setChatPlace(chatId, place);
        return id;
      }
      const tab: Tab = {
        id: activeId,
        kind: 'chat',
        chatId,
        ...tabPlace(place),
        ...newComfyUrlOf('chat'),
      };
      set({ tabs: withChatInPlace(tabs, tab) });
      applySnapshot(EMPTY_SNAPSHOT, get());
      return activeId;
    },

    replaceChat: (tabId, chatId, place = BROWSER_PLACE) => {
      const previous = get().tabs.find((tab) => tab.id === tabId);
      if (previous?.kind !== 'chat') return;
      set({
        tabs: get().tabs.map((tab) =>
          tab.id === tabId
            ? { id: tabId, kind: 'chat', chatId, ...tabPlace(place), comfyUrl: previous.comfyUrl }
            : tab,
        ),
      });
      if (previous.chatId !== undefined && previous.chatId !== chatId) {
        useChatStore.getState().unload(previous.chatId);
      }
    },

    setTabChat: (tabId, chatId) =>
      set({ tabs: get().tabs.map((tab) => (tab.id === tabId ? { ...tab, chatId } : tab)) }),

    setChatPlace: (chatId, place) => {
      set({
        tabs: get().tabs.map((tab) =>
          tab.chatId === chatId ? { ...tab, ...tabPlace(place) } : tab,
        ),
      });
    },
  };
};
