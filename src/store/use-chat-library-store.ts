import { create } from 'zustand';

import { CHAT_LIST_DRAWER_QUERY, matchesMedia } from '@/lib/media-query';
import { useSettingsStore } from '@/store/use-settings-store';

interface ChatLibraryState {
  readonly revision: number;
  readonly refresh: () => void;
  readonly openList: () => void;
  readonly drawerOpen: boolean;
  readonly setDrawerOpen: (open: boolean) => void;
  readonly toggleList: () => void;
  readonly deleting: string | null;
  readonly requestDelete: (chatId: string | null) => void;
}

export const useChatLibraryStore = create<ChatLibraryState>()((set, get) => ({
  revision: 0,
  refresh: () => set({ revision: get().revision + 1 }),
  openList: () => {
    if (matchesMedia(CHAT_LIST_DRAWER_QUERY)) set({ drawerOpen: true });
    else useSettingsStore.getState().setChatSidebarCollapsed(false);
  },
  drawerOpen: false,
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  deleting: null,
  requestDelete: (deleting) => set({ deleting }),
  toggleList: () => {
    const settings = useSettingsStore.getState();
    if (!settings.chatSidebarCollapsed && !matchesMedia(CHAT_LIST_DRAWER_QUERY)) {
      settings.setChatSidebarCollapsed(true);
      set({ drawerOpen: false });
      return;
    }
    set({ drawerOpen: !get().drawerOpen });
  },
}));
