import { create } from 'zustand';

export type SidePanelTab = 'queue' | 'history' | 'report' | 'settings';

interface SidePanelState {
  readonly tab: SidePanelTab;
  readonly setTab: (tab: SidePanelTab) => void;
  readonly chatOpen: boolean;
  readonly chatUsed: boolean;
  readonly setChatOpen: (open: boolean) => void;
  readonly chatSlide: 'in' | 'out' | null;
  readonly endChatSlide: () => void;
  readonly reportWatch: string | null;
  readonly watchReport: (tabId: string) => void;
  readonly clearReportWatch: () => void;
}

export const useSidePanelStore = create<SidePanelState>()((set) => ({
  tab: 'queue',
  setTab: (tab) =>
    set((state) => ({ tab, chatOpen: false, ...(state.chatOpen ? { chatSlide: 'out' } : {}) })),
  chatOpen: false,
  chatUsed: false,
  chatSlide: null,
  endChatSlide: () => set({ chatSlide: null }),
  setChatOpen: (open) =>
    set((state) =>
      state.chatOpen === open
        ? state
        : { chatOpen: open, chatUsed: state.chatUsed || open, chatSlide: open ? 'in' : 'out' },
    ),
  reportWatch: null,
  watchReport: (tabId) => set({ reportWatch: tabId }),
  clearReportWatch: () => set({ reportWatch: null }),
}));
