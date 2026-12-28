import { create } from 'zustand';

import type { MessageHit } from '@/chat/search';

export interface ChatSearchResult {
  readonly count: number;
  readonly hits: readonly MessageHit[];
}

export interface ChatSearchTarget {
  readonly chatId: string;
  readonly messageId: string;
}

interface ChatSearchState {
  readonly draft: string;
  readonly query: string;
  readonly running: boolean;
  readonly results: Readonly<Record<string, ChatSearchResult>>;
  readonly failed: number;
  readonly target: ChatSearchTarget | null;
  readonly setDraft: (draft: string) => void;
  readonly setTarget: (target: ChatSearchTarget | null) => void;
}

export const useChatSearchStore = create<ChatSearchState>()((set) => ({
  draft: '',
  query: '',
  running: false,
  results: {},
  failed: 0,
  target: null,
  setDraft: (draft) => set({ draft }),
  setTarget: (target) => set({ target }),
}));
